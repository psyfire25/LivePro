import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AdjustStockDto, CreateStockItemDto, UpdateStockItemDto } from './dto';

type StockRow = { quantity: number; lowAt: number | null };

/** True when stock is at or below its warning level. */
export const isLow = (s: StockRow) => s.lowAt !== null && s.quantity <= s.lowAt;

@Injectable()
export class StockService {
  constructor(private readonly prisma: PrismaService) {}

  async list(workspaceId: string) {
    const rows = await this.prisma.stockItem.findMany({
      where: { workspaceId },
      orderBy: { name: 'asc' },
    });
    return rows.map((r) => ({ ...r, low: isLow(r) }));
  }

  async create(workspaceId: string, dto: CreateStockItemDto, userId: string) {
    const { quantity = 0, ...rest } = dto;
    const item = await this.prisma.stockItem.create({
      data: {
        ...rest,
        workspaceId,
        quantity,
        movements: quantity
          ? { create: { delta: quantity, reason: 'RESTOCK', userId } }
          : undefined,
      },
    });
    return { ...item, low: isLow(item) };
  }

  async update(workspaceId: string, id: string, dto: UpdateStockItemDto) {
    await this.find(workspaceId, id);
    // quantity is deliberately ignored here: use adjust() so changes are recorded.
    const { quantity: _ignored, ...rest } = dto;
    void _ignored;
    const item = await this.prisma.stockItem.update({
      where: { id },
      data: rest,
    });
    return { ...item, low: isLow(item) };
  }

  async adjust(
    workspaceId: string,
    id: string,
    dto: AdjustStockDto,
    userId: string,
  ) {
    await this.find(workspaceId, id);
    const [item] = await this.prisma.$transaction([
      this.prisma.stockItem.update({
        where: { id },
        data: { quantity: { increment: dto.delta } },
      }),
      this.prisma.stockMovement.create({
        data: { stockItemId: id, delta: dto.delta, reason: dto.reason, userId },
      }),
    ]);
    return { ...item, low: isLow(item) };
  }

  async movements(workspaceId: string, id: string) {
    await this.find(workspaceId, id);
    return this.prisma.stockMovement.findMany({
      where: { stockItemId: id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async remove(workspaceId: string, id: string) {
    await this.find(workspaceId, id);
    await this.prisma.stockItem.delete({ where: { id } });
    return { ok: true };
  }

  private async find(workspaceId: string, id: string) {
    const s = await this.prisma.stockItem.findFirst({
      where: { id, workspaceId },
    });
    if (!s) throw new NotFoundException('Stock item not found');
    return s;
  }
}
