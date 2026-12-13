import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EntryKind, FinanceCategory, Prisma } from '../generated/prisma/client';
import { BudgetLineDto, CreateEntryDto, UpdateEntryDto } from './dto';

const entryInclude = {
  event: { select: { id: true, name: true } },
  booking: { select: { id: true, artistId: true } },
} as const;

export interface CategoryLine {
  kind: EntryKind;
  category: FinanceCategory;
  budgetMinor: number;
  actualMinor: number;
}

export interface Totals {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  /** Costs not yet paid. */
  owedMinor: number;
  /** Income not yet received. */
  dueMinor: number;
}

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Entries ────────────────────────────────────────────────────────────

  listEntries(
    workspaceId: string,
    f: {
      eventId?: string;
      kind?: EntryKind;
      from?: Date;
      to?: Date;
      unpaid?: boolean;
    },
  ) {
    return this.prisma.financeEntry.findMany({
      where: {
        workspaceId,
        eventId: f.eventId,
        kind: f.kind,
        paid: f.unpaid ? false : undefined,
        date: f.from || f.to ? { gte: f.from, lt: f.to } : undefined,
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      include: entryInclude,
    });
  }

  async createEntry(workspaceId: string, userId: string, dto: CreateEntryDto) {
    if (dto.eventId) await this.findEvent(workspaceId, dto.eventId);
    return this.prisma.financeEntry.create({
      data: {
        ...dto,
        workspaceId,
        createdById: userId,
        date: new Date(dto.date),
        paidAt: dto.paid ? new Date() : null,
      },
      include: entryInclude,
    });
  }

  /**
   * Artist fees follow their booking: only whether they've been paid can be
   * changed here; change the fee or cancel in Talent.
   */
  async updateEntry(workspaceId: string, id: string, dto: UpdateEntryDto) {
    const entry = await this.findEntry(workspaceId, id);
    if (entry.bookingId) {
      const other = Object.keys(dto).filter(
        (k) => k !== 'paid' && dto[k as keyof UpdateEntryDto] !== undefined,
      );
      if (other.length) {
        throw new BadRequestException(
          'This is an artist fee from Talent; change the booking instead',
        );
      }
    }
    if (dto.eventId) await this.findEvent(workspaceId, dto.eventId);
    const paidAt =
      dto.paid === undefined
        ? undefined
        : dto.paid
          ? (entry.paidAt ?? new Date())
          : null;
    return this.prisma.financeEntry.update({
      where: { id },
      data: {
        ...dto,
        date: dto.date ? new Date(dto.date) : undefined,
        paidAt,
      },
      include: entryInclude,
    });
  }

  async deleteEntry(workspaceId: string, id: string) {
    const entry = await this.findEntry(workspaceId, id);
    if (entry.bookingId) {
      throw new BadRequestException(
        'This is an artist fee from Talent; cancel the booking instead',
      );
    }
    await this.prisma.financeEntry.delete({ where: { id } });
    return { ok: true };
  }

  // ─── Budgets ────────────────────────────────────────────────────────────

  async getBudget(workspaceId: string, eventId: string) {
    await this.findEvent(workspaceId, eventId);
    return this.prisma.budgetLine.findMany({
      where: { eventId },
      orderBy: [{ kind: 'asc' }, { category: 'asc' }],
    });
  }

  async setBudget(
    workspaceId: string,
    eventId: string,
    lines: BudgetLineDto[],
  ) {
    await this.findEvent(workspaceId, eventId);
    const seen = new Set<string>();
    for (const l of lines) {
      const key = `${l.kind}:${l.category}`;
      if (seen.has(key)) {
        throw new BadRequestException(`${l.category} appears twice`);
      }
      seen.add(key);
    }
    await this.prisma.$transaction([
      this.prisma.budgetLine.deleteMany({ where: { eventId } }),
      this.prisma.budgetLine.createMany({
        data: lines
          .filter((l) => l.amountMinor > 0)
          .map((l) => ({ ...l, eventId })),
      }),
    ]);
    return this.getBudget(workspaceId, eventId);
  }

  // ─── Summaries ──────────────────────────────────────────────────────────

  /** Budget against actual for one event, plus the Traders till's takings during it. */
  async eventSummary(workspaceId: string, eventId: string) {
    const event = await this.findEvent(workspaceId, eventId);
    const [ws, entries, budget, traders] = await Promise.all([
      this.workspace(workspaceId),
      this.prisma.financeEntry.findMany({ where: { workspaceId, eventId } }),
      this.prisma.budgetLine.findMany({ where: { eventId } }),
      this.tradersTakings(workspaceId, event.startAt, event.endAt),
    ]);
    const lines = new Map<string, CategoryLine>();
    const line = (kind: EntryKind, category: FinanceCategory) => {
      const key = `${kind}:${category}`;
      let l = lines.get(key);
      if (!l) {
        l = { kind, category, budgetMinor: 0, actualMinor: 0 };
        lines.set(key, l);
      }
      return l;
    };
    for (const b of budget)
      line(b.kind, b.category).budgetMinor += b.amountMinor;
    for (const e of entries)
      line(e.kind, e.category).actualMinor += e.amountMinor;

    const totals = totalsOf(entries);
    const budgetTotals = {
      incomeMinor: sum(budget.filter((b) => b.kind === 'INCOME')),
      expenseMinor: sum(budget.filter((b) => b.kind === 'EXPENSE')),
    };
    return {
      currency: ws.currency,
      event: {
        id: event.id,
        name: event.name,
        startAt: event.startAt,
        endAt: event.endAt,
      },
      totals,
      budget: {
        ...budgetTotals,
        netMinor: budgetTotals.incomeMinor - budgetTotals.expenseMinor,
      },
      lines: [...lines.values()].sort(
        (a, b) =>
          a.kind.localeCompare(b.kind) ||
          ORDER.indexOf(a.category) - ORDER.indexOf(b.category),
      ),
      traders,
    };
  }

  /** Totals for the workspace and per event, over an optional date range. */
  async overview(workspaceId: string, range: { from?: Date; to?: Date }) {
    const date =
      range.from || range.to ? { gte: range.from, lt: range.to } : undefined;
    const [ws, entries, events] = await Promise.all([
      this.workspace(workspaceId),
      this.prisma.financeEntry.findMany({ where: { workspaceId, date } }),
      this.prisma.event.findMany({
        where: {
          workspaceId,
          ...(range.from || range.to
            ? { startAt: { lt: range.to }, endAt: { gte: range.from } }
            : {}),
        },
        orderBy: { startAt: 'asc' },
        select: {
          id: true,
          name: true,
          startAt: true,
          endAt: true,
          budgetLines: { select: { kind: true, amountMinor: true } },
        },
      }),
    ]);
    const byEvent = new Map<string, typeof entries>();
    for (const e of entries) {
      if (!e.eventId) continue;
      byEvent.set(e.eventId, [...(byEvent.get(e.eventId) ?? []), e]);
    }
    const byCategory = new Map<
      string,
      { kind: EntryKind; category: FinanceCategory; actualMinor: number }
    >();
    for (const e of entries) {
      const key = `${e.kind}:${e.category}`;
      const row = byCategory.get(key) ?? {
        kind: e.kind,
        category: e.category,
        actualMinor: 0,
      };
      row.actualMinor += e.amountMinor;
      byCategory.set(key, row);
    }
    return {
      currency: ws.currency,
      totals: totalsOf(entries),
      categories: [...byCategory.values()].sort(
        (a, b) =>
          a.kind.localeCompare(b.kind) ||
          ORDER.indexOf(a.category) - ORDER.indexOf(b.category),
      ),
      events: events.map((ev) => ({
        id: ev.id,
        name: ev.name,
        startAt: ev.startAt,
        endAt: ev.endAt,
        totals: totalsOf(byEvent.get(ev.id) ?? []),
        budgetExpenseMinor: sum(
          ev.budgetLines.filter((b) => b.kind === 'EXPENSE'),
        ),
        budgetIncomeMinor: sum(
          ev.budgetLines.filter((b) => b.kind === 'INCOME'),
        ),
      })),
    };
  }

  /**
   * What the Traders till took while the event ran, or null when the
   * workspace doesn't trade. Shown alongside the books, not added to them.
   */
  private async tradersTakings(workspaceId: string, from: Date, to: Date) {
    const ent = await this.prisma.moduleEntitlement.findUnique({
      where: { workspaceId_module: { workspaceId, module: 'TRADERS' } },
    });
    if (!ent || ent.status !== 'active') return null;
    const agg = await this.prisma.order.aggregate({
      where: {
        workspaceId,
        status: { not: 'CANCELLED' },
        placedAt: { gte: from, lte: to },
      },
      _sum: { totalMinor: true },
      _count: true,
    });
    return { salesMinor: agg._sum.totalMinor ?? 0, orders: agg._count };
  }

  private workspace(id: string) {
    return this.prisma.workspace.findUniqueOrThrow({
      where: { id },
      select: { currency: true },
    });
  }

  private async findEvent(workspaceId: string, id: string) {
    const e = await this.prisma.event.findFirst({ where: { id, workspaceId } });
    if (!e) throw new NotFoundException('Event not found');
    return e;
  }

  private async findEntry(workspaceId: string, id: string) {
    const e = await this.prisma.financeEntry.findFirst({
      where: { id, workspaceId },
    });
    if (!e) throw new NotFoundException('Entry not found');
    return e;
  }
}

const ORDER = Object.values(FinanceCategory);
const sum = (rows: { amountMinor: number }[]) =>
  rows.reduce((s, r) => s + r.amountMinor, 0);

export function totalsOf(
  entries: Pick<
    Prisma.FinanceEntryGetPayload<object>,
    'kind' | 'amountMinor' | 'paid'
  >[],
): Totals {
  const income = entries.filter((e) => e.kind === 'INCOME');
  const expense = entries.filter((e) => e.kind === 'EXPENSE');
  const incomeMinor = sum(income);
  const expenseMinor = sum(expense);
  return {
    incomeMinor,
    expenseMinor,
    netMinor: incomeMinor - expenseMinor,
    owedMinor: sum(expense.filter((e) => !e.paid)),
    dueMinor: sum(income.filter((e) => !e.paid)),
  };
}
