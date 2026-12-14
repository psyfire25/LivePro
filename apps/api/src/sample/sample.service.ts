import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { FinanceService } from '../finance/finance.service';
import {
  EventType,
  FinanceCategory,
  ScheduleKind,
  TaskPriority,
  TaskStatus,
} from '../generated/prisma/client';
import { TalentService } from '../talent/talent.service';
import { MenuService } from '../traders/menu.service';
import { OrdersService } from '../traders/orders.service';
import { StockService } from '../traders/stock.service';
import {
  WorkspacesService,
  type WorkspaceSummary,
} from '../workspaces/workspaces.service';

/** Marks the workspace as the caller's sample, so asking twice returns it. */
const SAMPLE_PLAN = 'sample';
const NAME = 'Hoxton Live (sample)';

/**
 * Builds a filled-in workspace for someone trying LivePro: a festival and a
 * club night with stages, run of show, tasks, shifts, a booked line-up,
 * budgets and books, and a food stall's menu, stock and sales. Everything is
 * made through the same services the app uses, so it behaves like real data.
 */
@Injectable()
export class SampleService {
  private readonly log = new Logger(SampleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly workspaces: WorkspacesService,
    private readonly talent: TalentService,
    private readonly finance: FinanceService,
    private readonly menu: MenuService,
    private readonly stock: StockService,
    private readonly orders: OrdersService,
  ) {}

  async createFor(userId: string): Promise<WorkspaceSummary> {
    const existing = await this.prisma.workspaceMember.findFirst({
      where: {
        userId,
        role: 'DIRECTOR',
        workspace: { entitlements: { some: { plan: SAMPLE_PLAN } } },
      },
      select: { workspaceId: true },
    });
    if (existing) {
      return (await this.workspaces.summary(existing.workspaceId, userId))!;
    }

    const ws = await this.workspaces.create(
      {
        name: NAME,
        modules: ['PRODUCTION', 'STAFFING', 'TALENT', 'FINANCE', 'TRADERS'],
      },
      userId,
    );
    try {
      await this.fill(ws.id, userId);
      // Marked last, so a half-built workspace is never handed back.
      await this.prisma.moduleEntitlement.update({
        where: {
          workspaceId_module: { workspaceId: ws.id, module: 'PRODUCTION' },
        },
        data: { plan: SAMPLE_PLAN },
      });
    } catch (e) {
      this.log.error(`Sample workspace failed: ${(e as Error).message}`);
      await this.prisma.workspace.delete({ where: { id: ws.id } });
      throw e;
    }
    return ws;
  }

  private async fill(w: string, userId: string) {
    // Times are whole days from midnight today (UTC), plus hours and minutes.
    const midnight = new Date();
    midnight.setUTCHours(0, 0, 0, 0);
    const at = (d: number, h: number, m = 0) =>
      new Date(midnight.getTime() + d * 86_400_000 + (h * 60 + m) * 60_000);
    const iso = (d: number, h: number, m = 0) => at(d, h, m).toISOString();

    // ─── Production ───────────────────────────────────────────────────────
    const event = (
      name: string,
      type: EventType,
      start: Date,
      end: Date,
      location: string,
    ) =>
      this.prisma.event.create({
        data: {
          workspaceId: w,
          name,
          type,
          startAt: start,
          endAt: end,
          location,
        },
      });
    const fest = await event(
      'Hoxton Winter Weekender',
      'FESTIVAL',
      at(6, 12),
      at(7, 23),
      'Hoxton Square, London',
    );
    const club = await event(
      'Friday Late: Warehouse Sessions',
      'CLUB_NIGHT',
      at(5, 22),
      at(6, 4),
      'The Arches, Shoreditch',
    );
    await event(
      'Founders Breakfast',
      'CONFERENCE',
      at(3, 8),
      at(3, 11),
      'Rivington Rooms',
    );
    const showcase = await event(
      'Autumn Showcase',
      'CONCERT',
      at(-20, 19),
      at(-20, 23),
      'Hoxton Hall',
    );

    const stage = (eventId: string, name: string, notes?: string) =>
      this.prisma.stage.create({ data: { eventId, name, notes } });
    const main = await stage(
      fest.id,
      'Main Stage',
      '40ft truss, L-Acoustics K2',
    );
    const yard = await stage(fest.id, 'Courtyard', 'Covered, 600 capacity');
    const bar = await stage(fest.id, 'Bar Room', 'DJs only, 150 capacity');
    const warehouse = await stage(club.id, 'Warehouse');

    const slots: [string | null, ScheduleKind, string, Date, Date, string?][] =
      [
        [main.id, 'DOORS', 'Doors open', at(6, 12), at(6, 12, 30)],
        [main.id, 'CHANGEOVER', 'Changeover', at(6, 13, 45), at(6, 14, 15)],
        [main.id, 'CHANGEOVER', 'Changeover', at(6, 15, 15), at(6, 15, 45)],
        [main.id, 'CHANGEOVER', 'Changeover', at(6, 17), at(6, 17, 45)],
        [bar.id, 'PERFORMANCE', 'DJ Ferro', at(6, 18), at(6, 20), 'DJ Ferro'],
        [
          bar.id,
          'PERFORMANCE',
          'Lumen b2b Kade',
          at(6, 20),
          at(6, 22),
          'Lumen b2b Kade',
        ],
        [main.id, 'CURFEW', 'Curfew', at(6, 22), at(6, 22, 15)],
        [main.id, 'DOORS', 'Doors open', at(7, 12), at(7, 12, 30)],
        [main.id, 'CURFEW', 'Curfew', at(7, 22), at(7, 22, 15)],
      ];
    await this.prisma.scheduleItem.createMany({
      data: slots.map(([stageId, kind, title, startAt, endAt, artist]) => ({
        eventId: fest.id,
        stageId,
        kind,
        title,
        startAt,
        endAt,
        artist,
      })),
    });
    await this.prisma.scheduleItem.create({
      data: {
        eventId: club.id,
        stageId: warehouse.id,
        kind: 'DOORS',
        title: 'Doors',
        startAt: at(5, 22),
        endAt: at(5, 22, 30),
      },
    });

    const tasks: [string, TaskPriority, string | null, TaskStatus, number][] = [
      ['Confirm generator delivery', 'HIGH', main.id, 'DONE', 2],
      [
        'Barrier plan sign-off with council',
        'CRITICAL',
        null,
        'IN_PROGRESS',
        3,
      ],
      ['Advance Velvet Static rider', 'HIGH', main.id, 'IN_PROGRESS', 4],
      ['Heaters for the Courtyard', 'MEDIUM', yard.id, 'BLOCKED', 4],
      ['Print wristbands and lanyards', 'MEDIUM', null, 'TODO', 4],
      ['Load-in schedule to suppliers', 'HIGH', null, 'DONE', 1],
      ['Bar Room DJ booth monitors', 'LOW', bar.id, 'TODO', 5],
      ['First aid cover booked', 'CRITICAL', null, 'DONE', 1],
      ['Artist parking passes', 'MEDIUM', main.id, 'TODO', 5],
    ];
    await this.prisma.task.createMany({
      data: tasks.map(([title, priority, stageId, status, due]) => ({
        eventId: fest.id,
        title,
        priority,
        stageId,
        status,
        dueAt: at(due, 17),
      })),
    });

    // ─── Staffing: your own shifts, and requests waiting for approval ────
    await this.prisma.shift.createMany({
      data: [
        {
          userId,
          eventId: fest.id,
          role: 'Site manager',
          startAt: at(6, 9),
          endAt: at(6, 23),
        },
        {
          userId,
          eventId: fest.id,
          role: 'Site manager',
          startAt: at(7, 10),
          endAt: at(7, 23),
        },
        {
          userId,
          eventId: club.id,
          role: 'Duty manager',
          startAt: at(5, 21),
          endAt: at(6, 4),
          notes: 'Keys from The Arches office',
        },
      ],
    });
    await this.prisma.staffingRequest.createMany({
      data: [
        { eventId: fest.id, role: 'Stewards', quantity: 12 },
        { eventId: fest.id, role: 'Bar staff', quantity: 8 },
        { eventId: fest.id, role: 'Runners', quantity: 4, status: 'APPROVED' },
      ],
    });

    // ─── Talent ──────────────────────────────────────────────────────────
    const roster: [
      string,
      string,
      string | null,
      string,
      number,
      string | null,
      string | null,
    ][] = [
      [
        'Velvet Static',
        'Indie rock',
        'Lighthouse Artists',
        'Manchester',
        850000,
        'Full backline supplied by band. 6 wedges, 2 IEM mixes. Drum riser 8×8.',
        'Green room for 6. Vegan hot meal, sparkling water, 2 crates of local lager.',
      ],
      [
        'North Atlas',
        'Electronic live',
        'Lighthouse Artists',
        'Bristol',
        320000,
        '2 × DI for laptops, stereo return, 1 wedge. Table 2m × 1m, stage left.',
        'Hot food for 3 after soundcheck.',
      ],
      [
        'Mira Vance',
        'Folk',
        null,
        'Glasgow',
        180000,
        'Vocal mic (SM58), acoustic DI, 1 wedge.',
        'Herbal tea, honey, quiet room.',
      ],
      [
        'The Pale Lanterns',
        'Post-punk',
        'Northside Agency',
        'Leeds',
        120000,
        'Shared backline OK. 4 wedges.',
        '4 pizzas.',
      ],
      [
        'Juno Okoro',
        'Soul',
        'Northside Agency',
        'London',
        220000,
        'Keys stand, 2 vocal mics, 3 wedges.',
        '4 on the guest list.',
      ],
      [
        'Saltmarsh',
        'Shoegaze',
        null,
        'Brighton',
        90000,
        'Bring own pedals; 2 guitar amps needed.',
        null,
      ],
      [
        'The Kites',
        'Indie pop',
        'Lighthouse Artists',
        'Sheffield',
        140000,
        null,
        null,
      ],
      [
        'Ama Lark',
        'House',
        'Club Mgmt',
        'London',
        150000,
        '3 × CDJ-3000, DJM-A9, 2 booth monitors.',
        'Taxi home after the set.',
      ],
      [
        'Rhea Kade',
        'Techno',
        'Club Mgmt',
        'Berlin',
        260000,
        '4 × CDJ-3000, DJM-V10.',
        'Flights to Heathrow, 1 night in a hotel.',
      ],
    ];
    const artist: Record<string, string> = {};
    for (const [
      name,
      genre,
      agent,
      homeCity,
      fee,
      techRider,
      hospitalityRider,
    ] of roster) {
      artist[name] = (
        await this.talent.createArtist(w, {
          name,
          genre,
          agent,
          homeCity,
          defaultFeeMinor: fee,
          techRider,
          hospitalityRider,
          email: `${name.toLowerCase().replace(/[^a-z]/g, '')}@example.com`,
        })
      ).id;
    }
    const book = (
      name: string,
      eventId: string,
      stageId: string | null,
      status: 'ENQUIRY' | 'OFFERED' | 'CONFIRMED',
      start: string,
      end: string,
      extra: {
        contract?: 'NONE' | 'SENT' | 'SIGNED';
        feeMinor?: number;
        notes?: string;
      } = {},
    ) =>
      this.talent.createBooking(w, {
        artistId: artist[name],
        eventId,
        stageId,
        status,
        setStart: start,
        setEnd: end,
        ...extra,
      });
    await book(
      'The Pale Lanterns',
      fest.id,
      main.id,
      'CONFIRMED',
      iso(6, 13),
      iso(6, 13, 45),
      { contract: 'SIGNED' },
    );
    await book(
      'Mira Vance',
      fest.id,
      main.id,
      'CONFIRMED',
      iso(6, 14, 15),
      iso(6, 15, 15),
      { contract: 'SIGNED' },
    );
    await book(
      'North Atlas',
      fest.id,
      main.id,
      'CONFIRMED',
      iso(6, 15, 45),
      iso(6, 17),
      { contract: 'SENT' },
    );
    await book(
      'Velvet Static',
      fest.id,
      main.id,
      'CONFIRMED',
      iso(6, 17, 45),
      iso(6, 19, 30),
      { contract: 'SIGNED', notes: 'Headline. Half the fee due on signature.' },
    );
    await book(
      'Juno Okoro',
      fest.id,
      yard.id,
      'CONFIRMED',
      iso(6, 13, 30),
      iso(6, 14, 30),
      { contract: 'SIGNED' },
    );
    await book(
      'Saltmarsh',
      fest.id,
      yard.id,
      'CONFIRMED',
      iso(6, 15),
      iso(6, 16),
    );
    await book(
      'The Kites',
      fest.id,
      yard.id,
      'OFFERED',
      iso(6, 16, 30),
      iso(6, 17, 30),
      { contract: 'SENT' },
    );
    await book(
      'Ama Lark',
      club.id,
      warehouse.id,
      'CONFIRMED',
      iso(5, 23),
      iso(6, 1),
      { contract: 'SIGNED' },
    );
    await book(
      'Rhea Kade',
      club.id,
      warehouse.id,
      'ENQUIRY',
      iso(6, 1),
      iso(6, 3),
      { feeMinor: 240000 },
    );
    await book(
      'Saltmarsh',
      showcase.id,
      null,
      'CONFIRMED',
      iso(-20, 20),
      iso(-20, 21),
      { contract: 'SIGNED', feeMinor: 80000 },
    );
    await book(
      'Juno Okoro',
      showcase.id,
      null,
      'CONFIRMED',
      iso(-20, 21, 30),
      iso(-20, 22, 45),
      { contract: 'SIGNED', feeMinor: 200000 },
    );

    // ─── Finance ─────────────────────────────────────────────────────────
    // The past show's artist fees have been paid.
    const fees = await this.prisma.financeEntry.findMany({
      where: { workspaceId: w, eventId: showcase.id },
      select: { id: true },
    });
    for (const f of fees)
      await this.finance.updateEntry(w, f.id, { paid: true });

    type E = [
      'INCOME' | 'EXPENSE',
      FinanceCategory,
      string,
      string | null,
      number,
      string,
      string | null,
      boolean,
    ];
    const entries: E[] = [
      [
        'INCOME',
        'TICKETS',
        'Advance tickets',
        'Skiddle',
        3412500,
        iso(-2, 12),
        fest.id,
        true,
      ],
      [
        'INCOME',
        'SPONSORSHIP',
        'Headline sponsor',
        'Old Street Brewery',
        1000000,
        iso(4, 12),
        fest.id,
        false,
      ],
      [
        'EXPENSE',
        'PRODUCTION',
        'PA and lighting hire',
        'Loud & Clear Ltd',
        1450000,
        iso(1, 12),
        fest.id,
        false,
      ],
      [
        'EXPENSE',
        'PRODUCTION',
        'Generators (2 × 100kVA)',
        'PowerOn',
        380000,
        iso(-1, 12),
        fest.id,
        true,
      ],
      [
        'EXPENSE',
        'VENUE',
        'Square hire and council licence',
        'Hackney Council',
        900000,
        iso(-10, 12),
        fest.id,
        true,
      ],
      [
        'EXPENSE',
        'STAFFING',
        'Security (24 SIA staff)',
        'Shield Events',
        640000,
        iso(7, 12),
        fest.id,
        false,
      ],
      [
        'EXPENSE',
        'MARKETING',
        'Instagram and poster campaign',
        'Poster Gang',
        210000,
        iso(-14, 12),
        fest.id,
        true,
      ],
      [
        'INCOME',
        'TICKETS',
        'Door and advance',
        null,
        1260000,
        iso(-20, 23),
        showcase.id,
        true,
      ],
      [
        'EXPENSE',
        'VENUE',
        'Hall hire',
        'Hoxton Hall',
        350000,
        iso(-20, 12),
        showcase.id,
        true,
      ],
      [
        'INCOME',
        'TICKETS',
        'Advance tickets',
        'Resident Advisor',
        480000,
        iso(-1, 12),
        club.id,
        true,
      ],
      [
        'EXPENSE',
        'VENUE',
        'Warehouse hire',
        'The Arches',
        250000,
        iso(5, 12),
        club.id,
        false,
      ],
      [
        'EXPENSE',
        'OTHER',
        'Accountant (quarterly)',
        'Ledger & Co',
        60000,
        iso(-5, 12),
        null,
        true,
      ],
    ];
    for (const [
      kind,
      category,
      description,
      counterparty,
      amountMinor,
      date,
      eventId,
      paid,
    ] of entries) {
      await this.finance.createEntry(w, userId, {
        kind,
        category,
        description,
        counterparty,
        amountMinor,
        date,
        eventId,
        paid,
      });
    }
    await this.finance.setBudget(w, fest.id, [
      { kind: 'EXPENSE', category: 'TALENT', amountMinor: 1800000 },
      { kind: 'EXPENSE', category: 'PRODUCTION', amountMinor: 1700000 },
      { kind: 'EXPENSE', category: 'VENUE', amountMinor: 900000 },
      { kind: 'EXPENSE', category: 'STAFFING', amountMinor: 600000 },
      { kind: 'EXPENSE', category: 'MARKETING', amountMinor: 300000 },
      { kind: 'INCOME', category: 'TICKETS', amountMinor: 4500000 },
      { kind: 'INCOME', category: 'SPONSORSHIP', amountMinor: 1000000 },
    ]);
    await this.finance.setBudget(w, club.id, [
      { kind: 'EXPENSE', category: 'TALENT', amountMinor: 350000 },
      { kind: 'EXPENSE', category: 'VENUE', amountMinor: 250000 },
      { kind: 'INCOME', category: 'TICKETS', amountMinor: 900000 },
    ]);

    // ─── Traders: a burger stall ─────────────────────────────────────────
    const stockItem = async (
      name: string,
      unit: string,
      quantity: number,
      lowAt: number,
      costMinor: number,
      supplier: string,
    ) =>
      (
        await this.stock.create(
          w,
          { name, unit, quantity, lowAt, costMinor, supplier },
          userId,
        )
      ).id;
    const buns = await stockItem(
      'Brioche buns',
      'each',
      140,
      30,
      35,
      'E5 Bakehouse',
    );
    const patties = await stockItem(
      'Beef patties',
      'each',
      18,
      25,
      120,
      'Turner & George',
    );
    const halloumi = await stockItem(
      'Halloumi',
      'kg',
      4,
      1,
      1400,
      'Cypriot Deli',
    );
    const chips = await stockItem('Fries', 'kg', 22, 5, 180, 'Brakes');
    const cans = await stockItem('Cans of cola', 'each', 96, 24, 45, 'Brakes');

    const mains = await this.menu.createCategory(w, {
      name: 'Burgers',
      sortOrder: 1,
    });
    const sides = await this.menu.createCategory(w, {
      name: 'Sides',
      sortOrder: 2,
    });
    const drinks = await this.menu.createCategory(w, {
      name: 'Drinks',
      sortOrder: 3,
    });
    const item = async (
      name: string,
      priceMinor: number,
      categoryId: string,
      ingredients: { stockItemId: string; quantity: number }[],
      allergens: string[] = [],
      description?: string,
    ) =>
      (
        await this.menu.createItem(w, {
          name,
          priceMinor,
          categoryId,
          ingredients,
          allergens,
          description,
        })
      ).id;
    const classic = await item(
      'Classic burger',
      950,
      mains.id,
      [
        { stockItemId: buns, quantity: 1 },
        { stockItemId: patties, quantity: 1 },
      ],
      ['gluten', 'milk', 'egg'],
      'Beef, cheese, pickles, house sauce',
    );
    const double = await item(
      'Double smash',
      1250,
      mains.id,
      [
        { stockItemId: buns, quantity: 1 },
        { stockItemId: patties, quantity: 2 },
      ],
      ['gluten', 'milk', 'egg'],
    );
    const veggie = await item(
      'Halloumi burger',
      950,
      mains.id,
      [
        { stockItemId: buns, quantity: 1 },
        { stockItemId: halloumi, quantity: 0.12 },
      ],
      ['gluten', 'milk'],
    );
    const fries = await item('Fries', 400, sides.id, [
      { stockItemId: chips, quantity: 0.2 },
    ]);
    const cola = await item('Cola', 250, drinks.id, [
      { stockItemId: cans, quantity: 1 },
    ]);

    // Sales at the past show, and earlier today; the last few still in the kitchen.
    type Line = [string, number];
    const sale = async (
      placedAt: Date,
      payment: 'CARD' | 'CASH' | 'CONTACTLESS',
      lines: Line[],
      status: 'COMPLETED' | 'READY' | 'PREPARING' | 'OPEN',
    ) => {
      const { order } = await this.orders.create(w, userId, {
        id: randomUUID(),
        payment,
        placedAt: placedAt.toISOString(),
        items: lines.map(([menuItemId, quantity]) => ({
          menuItemId,
          quantity,
        })),
      });
      const flow = ['PREPARING', 'READY', 'COMPLETED'] as const;
      for (const s of flow) {
        if (status === 'OPEN') break;
        await this.orders.setStatus(w, order.id, s, userId);
        if (s === status) break;
      }
    };
    const baskets: Line[][] = [
      [
        [classic, 2],
        [fries, 2],
        [cola, 2],
      ],
      [
        [double, 1],
        [fries, 1],
      ],
      [
        [veggie, 1],
        [cola, 1],
      ],
      [
        [classic, 1],
        [fries, 1],
        [cola, 1],
      ],
      [
        [double, 2],
        [fries, 1],
      ],
      [
        [veggie, 2],
        [fries, 2],
        [cola, 2],
      ],
    ];
    const pays = ['CARD', 'CONTACTLESS', 'CASH'] as const;
    for (let i = 0; i < 12; i++) {
      await sale(
        at(-20, 19, 10 + i * 12),
        pays[i % 3],
        baskets[i % baskets.length],
        'COMPLETED',
      );
    }
    const now = Date.now();
    for (let i = 0; i < 9; i++) {
      const placed = new Date(now - (90 - i * 10) * 60_000);
      const status =
        i < 6
          ? 'COMPLETED'
          : i === 6
            ? 'READY'
            : i === 7
              ? 'PREPARING'
              : 'OPEN';
      await sale(
        placed,
        pays[(i + 1) % 3],
        baskets[(i + 2) % baskets.length],
        status,
      );
    }
  }
}
