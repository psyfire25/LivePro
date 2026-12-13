import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface SalesReport {
  from: string;
  to: string;
  currency: string;
  orderCount: number;
  revenueMinor: number;
  averageMinor: number;
  byPayment: { payment: string; count: number; totalMinor: number }[];
  topItems: { name: string; quantity: number; totalMinor: number }[];
  /** One bucket per hour that had sales; `hour` is the ISO start of the hour (UTC). */
  byHour: { hour: string; count: number; totalMinor: number }[];
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Sales between `from` and `to`, leaving out cancelled orders. */
  async sales(workspaceId: string, from: Date, to: Date): Promise<SalesReport> {
    const where = {
      workspaceId,
      status: { not: 'CANCELLED' as const },
      placedAt: { gte: from, lt: to },
    };
    const [ws, totals, byPayment, items, orders] = await Promise.all([
      this.prisma.workspace.findUniqueOrThrow({
        where: { id: workspaceId },
        select: { currency: true },
      }),
      this.prisma.order.aggregate({
        where,
        _count: true,
        _sum: { totalMinor: true },
      }),
      this.prisma.order.groupBy({
        by: ['payment'],
        where,
        _count: true,
        _sum: { totalMinor: true },
      }),
      this.prisma.orderItem.findMany({
        where: { order: where },
        select: { name: true, quantity: true, unitPriceMinor: true },
      }),
      this.prisma.order.findMany({
        where,
        select: { placedAt: true, totalMinor: true },
      }),
    ]);

    const itemMap = new Map<string, { quantity: number; totalMinor: number }>();
    for (const i of items) {
      const cur = itemMap.get(i.name) ?? { quantity: 0, totalMinor: 0 };
      cur.quantity += i.quantity;
      cur.totalMinor += i.quantity * i.unitPriceMinor;
      itemMap.set(i.name, cur);
    }
    const hourMap = new Map<string, { count: number; totalMinor: number }>();
    for (const o of orders) {
      const h = new Date(o.placedAt);
      h.setUTCMinutes(0, 0, 0);
      const key = h.toISOString();
      const cur = hourMap.get(key) ?? { count: 0, totalMinor: 0 };
      cur.count += 1;
      cur.totalMinor += o.totalMinor;
      hourMap.set(key, cur);
    }

    const orderCount = totals._count;
    const revenueMinor = totals._sum.totalMinor ?? 0;
    return {
      from: from.toISOString(),
      to: to.toISOString(),
      currency: ws.currency,
      orderCount,
      revenueMinor,
      averageMinor: orderCount ? Math.round(revenueMinor / orderCount) : 0,
      byPayment: byPayment
        .map((p) => ({
          payment: p.payment,
          count: p._count,
          totalMinor: p._sum.totalMinor ?? 0,
        }))
        .sort((a, b) => b.totalMinor - a.totalMinor),
      topItems: [...itemMap]
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 20),
      byHour: [...hourMap]
        .map(([hour, v]) => ({ hour, ...v }))
        .sort((a, b) => a.hour.localeCompare(b.hour)),
    };
  }
}
