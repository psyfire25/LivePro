import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { OrderStatus, Prisma } from '../generated/prisma/client';
import { CreateOrderDto } from './dto';

export const orderInclude = {
  items: {
    select: {
      id: true,
      menuItemId: true,
      name: true,
      unitPriceMinor: true,
      quantity: true,
      notes: true,
    },
  },
} as const;

/** Where an order can go from each status. Completed and cancelled are final. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  OPEN: ['PREPARING', 'READY', 'COMPLETED', 'CANCELLED'],
  PREPARING: ['OPEN', 'READY', 'COMPLETED', 'CANCELLED'],
  READY: ['PREPARING', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

/** A till clock that runs ahead is trusted by up to five minutes. */
const MAX_CLOCK_SKEW_MS = 5 * 60_000;

export type SyncResult =
  | { id: string; status: 'created' | 'duplicate'; number: number }
  | { id: string; status: 'rejected'; error: string };

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  list(
    workspaceId: string,
    opts: { statuses?: OrderStatus[]; since?: Date; limit?: number } = {},
  ) {
    return this.prisma.order.findMany({
      where: {
        workspaceId,
        ...(opts.statuses?.length ? { status: { in: opts.statuses } } : {}),
        ...(opts.since ? { placedAt: { gte: opts.since } } : {}),
      },
      orderBy: { placedAt: 'desc' },
      take: Math.min(opts.limit ?? 100, 500),
      include: orderInclude,
    });
  }

  /**
   * Records a sale. Safe to call again with the same id (the till retries
   * after network errors): the stored order is returned and nothing changes.
   * Prices come from the current menu. The till's name and price for a line
   * are used only when that menu item has been deleted since the sale.
   * Sales are never refused for low stock, because the sale has already
   * happened at the counter; stock can go negative and shows as low.
   */
  async create(workspaceId: string, userId: string, dto: CreateOrderDto) {
    const existing = await this.findExisting(workspaceId, dto.id);
    if (existing) return { order: existing, created: false };

    const menuIds = [...new Set(dto.items.map((l) => l.menuItemId))];
    const menu = await this.prisma.menuItem.findMany({
      where: { workspaceId, id: { in: menuIds } },
      include: { ingredients: true },
    });
    const byId = new Map(menu.map((m) => [m.id, m]));

    const usage = new Map<string, number>();
    const lines = dto.items.map((l) => {
      const m = byId.get(l.menuItemId);
      if (m) {
        for (const ing of m.ingredients) {
          usage.set(
            ing.stockItemId,
            (usage.get(ing.stockItemId) ?? 0) + ing.quantity * l.quantity,
          );
        }
        return {
          menuItemId: m.id,
          name: m.name,
          unitPriceMinor: m.priceMinor,
          quantity: l.quantity,
          notes: l.notes,
        };
      }
      if (l.name && l.unitPriceMinor !== undefined) {
        return {
          menuItemId: null,
          name: l.name,
          unitPriceMinor: l.unitPriceMinor,
          quantity: l.quantity,
          notes: l.notes,
        };
      }
      throw new BadRequestException(`Menu item ${l.menuItemId} not found`);
    });
    const totalMinor = lines.reduce(
      (sum, l) => sum + l.unitPriceMinor * l.quantity,
      0,
    );

    const now = Date.now();
    let placedAt = dto.placedAt ? new Date(dto.placedAt) : new Date(now);
    if (placedAt.getTime() > now + MAX_CLOCK_SKEW_MS) placedAt = new Date(now);

    try {
      const order = await this.prisma.$transaction(async (tx) => {
        // Locks the workspace row, so concurrent orders get consecutive numbers.
        const { orderSeq } = await tx.workspace.update({
          where: { id: workspaceId },
          data: { orderSeq: { increment: 1 } },
          select: { orderSeq: true },
        });
        const created = await tx.order.create({
          data: {
            id: dto.id,
            workspaceId,
            number: orderSeq,
            payment: dto.payment,
            type: dto.type ?? 'TAKEAWAY',
            customerName: dto.customerName,
            totalMinor,
            placedAt,
            takenById: userId,
            items: { create: lines },
          },
          include: orderInclude,
        });
        for (const [stockItemId, qty] of usage) {
          await tx.stockItem.update({
            where: { id: stockItemId },
            data: { quantity: { decrement: qty } },
          });
          await tx.stockMovement.create({
            data: {
              stockItemId,
              delta: -qty,
              reason: 'SALE',
              orderId: dto.id,
              userId,
            },
          });
        }
        return created;
      });
      return { order, created: true };
    } catch (e) {
      // Two copies of the same order raced each other; the other one won.
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const again = await this.findExisting(workspaceId, dto.id);
        if (again) return { order: again, created: false };
      }
      throw e;
    }
  }

  /** Uploads orders a till took while offline. Each is handled on its own, so one bad order doesn't block the rest. */
  async sync(
    workspaceId: string,
    userId: string,
    orders: CreateOrderDto[],
  ): Promise<SyncResult[]> {
    const results: SyncResult[] = [];
    for (const dto of orders) {
      try {
        const { order, created } = await this.create(workspaceId, userId, dto);
        results.push({
          id: dto.id,
          status: created ? 'created' : 'duplicate',
          number: order.number,
        });
      } catch (e) {
        results.push({
          id: dto.id,
          status: 'rejected',
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }
    return results;
  }

  async setStatus(
    workspaceId: string,
    id: string,
    status: OrderStatus,
    userId: string,
  ) {
    const order = await this.prisma.order.findFirst({
      where: { id, workspaceId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status === status) {
      return this.prisma.order.findUniqueOrThrow({
        where: { id },
        include: orderInclude,
      });
    }
    if (!NEXT_STATUS[order.status].includes(status)) {
      throw new BadRequestException(
        `Can't move an order from ${order.status} to ${status}`,
      );
    }
    return this.prisma.$transaction(async (tx) => {
      if (status === 'CANCELLED') {
        // Put back what the sale took out of stock.
        const sales = await tx.stockMovement.groupBy({
          by: ['stockItemId'],
          where: { orderId: id, reason: 'SALE' },
          _sum: { delta: true },
        });
        for (const s of sales) {
          const back = -(s._sum.delta ?? 0);
          if (!back) continue;
          await tx.stockItem.update({
            where: { id: s.stockItemId },
            data: { quantity: { increment: back } },
          });
          await tx.stockMovement.create({
            data: {
              stockItemId: s.stockItemId,
              delta: back,
              reason: 'SALE',
              orderId: id,
              userId,
            },
          });
        }
      }
      return tx.order.update({
        where: { id },
        data: { status },
        include: orderInclude,
      });
    });
  }

  private async findExisting(workspaceId: string, id: string) {
    const o = await this.prisma.order.findUnique({
      where: { id },
      include: orderInclude,
    });
    if (o && o.workspaceId !== workspaceId) {
      throw new ConflictException('Order id already used');
    }
    return o;
  }
}
