import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
const request = require('supertest');
import { as, createTestApp, uid } from './helpers';

/** Talent bookings, and how they flow into the run of show and the books. */
describe('Talent and Finance (e2e)', () => {
  let app: INestApplication;
  let http: () => any;
  const owner = uid('owner');
  const manager = uid('manager');
  const staff = uid('staff');
  const outsider = uid('outsider');
  let ws: string;
  let other: string;
  let eventId: string;
  let stageId: string;
  let artistId: string;
  let bookingId: string;
  const talent = () => `/workspaces/${ws}/talent`;
  const finance = () => `/workspaces/${ws}/finance`;
  // The event is under way, so a sale on the till now falls inside it.
  const start = new Date(Date.now() - 2 * 3600_000);
  const at = (h: number) =>
    new Date(start.getTime() + h * 3600_000).toISOString();

  beforeAll(async () => {
    ({ app } = await createTestApp());
    http = () => request(app.getHttpServer());
    ws = (
      await http()
        .post('/workspaces')
        .set(as(owner))
        .send({
          name: 'Promoter',
          modules: ['PRODUCTION', 'TALENT', 'FINANCE', 'TRADERS'],
        })
        .expect(201)
    ).body.id;
    other = (
      await http()
        .post('/workspaces')
        .set(as(owner))
        .send({ name: 'Production only', modules: ['PRODUCTION'] })
        .expect(201)
    ).body.id;
    for (const [user, role] of [
      [manager, 'MANAGER'],
      [staff, 'STAFF'],
    ]) {
      await http().get('/me').set(as(user)).expect(200);
      await http()
        .post(`/workspaces/${ws}/members`)
        .set(as(owner))
        .send({ userId: user, role })
        .expect(201);
    }
    await http().get('/me').set(as(outsider)).expect(200);
    eventId = (
      await http()
        .post('/events')
        .set(as(owner))
        .send({
          name: 'Warehouse Night',
          type: 'CLUB_NIGHT',
          startAt: at(0),
          endAt: at(8),
          workspaceId: ws,
        })
        .expect(201)
    ).body.id;
    stageId = (
      await http()
        .post(`/events/${eventId}/stages`)
        .set(as(owner))
        .send({ name: 'Main room' })
        .expect(201)
    ).body.id;
  });
  afterAll(() => app.close());

  it('reports the workspace currency', async () => {
    const res = await http()
      .get(`/workspaces/${ws}`)
      .set(as(staff))
      .expect(200);
    expect(res.body.currency).toBe('GBP');
  });

  it('keeps Talent to members of workspaces that have it', async () => {
    await http().get(`${talent()}/artists`).set(as(outsider)).expect(404);
    await http()
      .get(`/workspaces/${other}/talent/artists`)
      .set(as(owner))
      .expect(404);
    await http()
      .post(`${talent()}/artists`)
      .set(as(staff))
      .send({ name: 'Nope' })
      .expect(403);
  });

  it('managers add artists; staff see them without fees or contact details', async () => {
    const res = await http()
      .post(`${talent()}/artists`)
      .set(as(manager))
      .send({
        name: 'DJ Kestrel',
        agent: 'Northside Agency',
        email: 'kestrel@example.com',
        defaultFeeMinor: 120000,
        techRider: '2 x CDJ-3000, DJM-V10',
      })
      .expect(201);
    artistId = res.body.id;
    await http()
      .post(`${talent()}/artists`)
      .set(as(manager))
      .send({ name: 'Bad email', email: 'not-an-email' })
      .expect(400);

    const asStaff = await http()
      .get(`${talent()}/artists`)
      .set(as(staff))
      .expect(200);
    const seen = asStaff.body.find((a: any) => a.id === artistId);
    expect(seen.techRider).toBe('2 x CDJ-3000, DJM-V10');
    expect(seen.defaultFeeMinor).toBeNull();
    expect(seen.email).toBeNull();
    const asManager = await http()
      .get(`${talent()}/artists/${artistId}`)
      .set(as(manager))
      .expect(200);
    expect(asManager.body.defaultFeeMinor).toBe(120000);
  });

  it('rejects bookings for other workspaces, bad stages and bad times', async () => {
    const elsewhere = (
      await http()
        .post('/events')
        .set(as(owner))
        .send({
          name: 'Other',
          type: 'CONCERT',
          startAt: at(0),
          endAt: at(2),
          workspaceId: other,
        })
        .expect(201)
    ).body.id;
    await http()
      .post(`${talent()}/bookings`)
      .set(as(manager))
      .send({ artistId, eventId: elsewhere })
      .expect(404);
    await http()
      .post(`${talent()}/bookings`)
      .set(as(manager))
      .send({ artistId, eventId, stageId: 'nope' })
      .expect(404);
    await http()
      .post(`${talent()}/bookings`)
      .set(as(manager))
      .send({ artistId, eventId, setStart: at(3) })
      .expect(400);
    await http()
      .post(`${talent()}/bookings`)
      .set(as(manager))
      .send({ artistId, eventId, setStart: at(3), setEnd: at(2) })
      .expect(400);
  });

  it('an enquiry takes the artist fee but touches neither the run of show nor the books', async () => {
    const res = await http()
      .post(`${talent()}/bookings`)
      .set(as(manager))
      .send({ artistId, eventId, stageId, setStart: at(2), setEnd: at(4) })
      .expect(201);
    bookingId = res.body.id;
    expect(res.body.status).toBe('ENQUIRY');
    expect(res.body.feeMinor).toBe(120000);
    expect(res.body.scheduleItem).toBeNull();
    expect(res.body.financeEntry).toBeNull();
  });

  it('confirming puts the set on the run of show and the fee in the books', async () => {
    const res = await http()
      .patch(`${talent()}/bookings/${bookingId}`)
      .set(as(manager))
      .send({ status: 'CONFIRMED', contract: 'SIGNED' })
      .expect(200);
    expect(res.body.scheduleItem).not.toBeNull();
    expect(res.body.financeEntry).toEqual(
      expect.objectContaining({ paid: false }),
    );

    const schedule = await http()
      .get(`/events/${eventId}/schedule`)
      .set(as(staff))
      .expect(200);
    const slot = schedule.body.find((s: any) => s.bookingId === bookingId);
    expect(slot).toEqual(
      expect.objectContaining({
        title: 'DJ Kestrel',
        kind: 'PERFORMANCE',
        stageId,
        startAt: at(2),
      }),
    );

    await http()
      .delete(`/events/${eventId}/schedule/${slot.id}`)
      .set(as(owner))
      .expect(400);
    await http()
      .patch(`/events/${eventId}/schedule/${slot.id}`)
      .set(as(owner))
      .send({ title: 'Renamed' })
      .expect(400);

    const entries = await http()
      .get(`${finance()}/entries?eventId=${eventId}`)
      .set(as(manager))
      .expect(200);
    expect(entries.body).toEqual([
      expect.objectContaining({
        kind: 'EXPENSE',
        category: 'TALENT',
        amountMinor: 120000,
        description: 'DJ Kestrel fee',
        counterparty: 'Northside Agency',
        bookingId,
      }),
    ]);
  });

  it('moving the set and changing the fee follow through', async () => {
    await http()
      .patch(`${talent()}/bookings/${bookingId}`)
      .set(as(manager))
      .send({ setStart: at(3), setEnd: at(5), feeMinor: 150000 })
      .expect(200);
    const schedule = await http()
      .get(`/events/${eventId}/schedule`)
      .set(as(staff))
      .expect(200);
    const slots = schedule.body.filter((s: any) => s.bookingId === bookingId);
    expect(slots).toHaveLength(1);
    expect(slots[0].startAt).toBe(at(3));
    const entries = await http()
      .get(`${finance()}/entries?eventId=${eventId}`)
      .set(as(manager))
      .expect(200);
    expect(entries.body[0].amountMinor).toBe(150000);
  });

  it('staff see the booking but not the fee', async () => {
    const res = await http()
      .get(`${talent()}/bookings?eventId=${eventId}`)
      .set(as(staff))
      .expect(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].feeMinor).toBeNull();
    expect(res.body[0].artist.name).toBe('DJ Kestrel');
  });

  it('Finance is for managers of workspaces that have it', async () => {
    await http().get(`${finance()}/overview`).set(as(staff)).expect(403);
    await http().get(`${finance()}/overview`).set(as(outsider)).expect(404);
    await http()
      .get(`/workspaces/${other}/finance/overview`)
      .set(as(owner))
      .expect(404);
  });

  it('artist fees can only be marked paid from Finance', async () => {
    const [fee] = (
      await http()
        .get(`${finance()}/entries?eventId=${eventId}`)
        .set(as(manager))
        .expect(200)
    ).body;
    await http()
      .patch(`${finance()}/entries/${fee.id}`)
      .set(as(manager))
      .send({ amountMinor: 1 })
      .expect(400);
    await http()
      .delete(`${finance()}/entries/${fee.id}`)
      .set(as(manager))
      .expect(400);
    const paid = await http()
      .patch(`${finance()}/entries/${fee.id}`)
      .set(as(manager))
      .send({ paid: true })
      .expect(200);
    expect(paid.body.paidAt).not.toBeNull();
  });

  it('records income and costs, with budgets and till takings per event', async () => {
    await http()
      .post(`${finance()}/entries`)
      .set(as(manager))
      .send({
        kind: 'INCOME',
        category: 'TICKETS',
        description: 'Advance tickets',
        amountMinor: 500000,
        date: at(0),
        eventId,
        paid: true,
      })
      .expect(201);
    const sound = await http()
      .post(`${finance()}/entries`)
      .set(as(manager))
      .send({
        kind: 'EXPENSE',
        category: 'PRODUCTION',
        description: 'Sound hire',
        counterparty: 'Loud Ltd',
        amountMinor: 80000,
        date: at(0),
        eventId,
      })
      .expect(201);
    await http()
      .post(`${finance()}/entries`)
      .set(as(manager))
      .send({
        kind: 'EXPENSE',
        category: 'OTHER',
        description: 'Zero',
        amountMinor: 0,
        date: at(0),
      })
      .expect(400);
    await http()
      .post(`${finance()}/entries`)
      .set(as(manager))
      .send({
        kind: 'EXPENSE',
        category: 'OTHER',
        description: 'Wrong event',
        amountMinor: 100,
        date: at(0),
        eventId: 'nope',
      })
      .expect(404);

    await http()
      .put(`${finance()}/events/${eventId}/budget`)
      .set(as(manager))
      .send({
        lines: [
          { kind: 'EXPENSE', category: 'TALENT', amountMinor: 140000 },
          { kind: 'EXPENSE', category: 'TALENT', amountMinor: 1 },
        ],
      })
      .expect(400);
    const budget = await http()
      .put(`${finance()}/events/${eventId}/budget`)
      .set(as(manager))
      .send({
        lines: [
          { kind: 'EXPENSE', category: 'TALENT', amountMinor: 140000 },
          { kind: 'EXPENSE', category: 'PRODUCTION', amountMinor: 100000 },
          { kind: 'INCOME', category: 'TICKETS', amountMinor: 600000 },
          { kind: 'EXPENSE', category: 'MARKETING', amountMinor: 0 },
        ],
      })
      .expect(200);
    expect(budget.body).toHaveLength(3);

    // A sale on the till during the event shows alongside the books.
    const menu = `/workspaces/${ws}/traders/menu/items`;
    const item = (
      await http()
        .post(menu)
        .set(as(owner))
        .send({ name: 'Water', priceMinor: 250 })
        .expect(201)
    ).body.id;
    await http()
      .post(`/workspaces/${ws}/traders/orders`)
      .set(as(staff))
      .send({
        id: randomUUID(),
        payment: 'CASH',
        items: [{ menuItemId: item, quantity: 4 }],
      })
      .expect(201);

    const summary = await http()
      .get(`${finance()}/events/${eventId}`)
      .set(as(manager))
      .expect(200);
    expect(summary.body.currency).toBe('GBP');
    expect(summary.body.totals).toEqual({
      incomeMinor: 500000,
      expenseMinor: 230000,
      netMinor: 270000,
      owedMinor: 80000,
      dueMinor: 0,
    });
    expect(summary.body.budget).toEqual({
      incomeMinor: 600000,
      expenseMinor: 240000,
      netMinor: 360000,
    });
    expect(summary.body.lines).toEqual(
      expect.arrayContaining([
        {
          kind: 'EXPENSE',
          category: 'TALENT',
          budgetMinor: 140000,
          actualMinor: 150000,
        },
        {
          kind: 'EXPENSE',
          category: 'PRODUCTION',
          budgetMinor: 100000,
          actualMinor: 80000,
        },
        {
          kind: 'INCOME',
          category: 'TICKETS',
          budgetMinor: 600000,
          actualMinor: 500000,
        },
      ]),
    );
    expect(summary.body.traders).toEqual({ salesMinor: 1000, orders: 1 });

    const overview = await http()
      .get(`${finance()}/overview`)
      .set(as(owner))
      .expect(200);
    const row = overview.body.events.find((e: any) => e.id === eventId);
    expect(row.totals.netMinor).toBe(270000);
    expect(row.budgetExpenseMinor).toBe(240000);

    const owed = await http()
      .get(`${finance()}/entries?unpaid=true&kind=EXPENSE`)
      .set(as(manager))
      .expect(200);
    expect(owed.body.map((e: any) => e.id)).toEqual([sound.body.id]);
    await http()
      .get(`${finance()}/entries?kind=SIDEWAYS`)
      .set(as(manager))
      .expect(400);
  });

  it('cancelling clears the slot; a fee already paid stays in the books', async () => {
    await http()
      .patch(`${talent()}/bookings/${bookingId}`)
      .set(as(manager))
      .send({ status: 'CANCELLED' })
      .expect(200);
    const schedule = await http()
      .get(`/events/${eventId}/schedule`)
      .set(as(staff))
      .expect(200);
    expect(schedule.body.some((s: any) => s.bookingId === bookingId)).toBe(
      false,
    );
    const fees = await http()
      .get(`${finance()}/entries?eventId=${eventId}&kind=EXPENSE`)
      .set(as(manager))
      .expect(200);
    expect(
      fees.body.some((e: any) => e.bookingId === bookingId && e.paid),
    ).toBe(true);
  });

  it('an unpaid fee goes when its booking is cancelled', async () => {
    const b = (
      await http()
        .post(`${talent()}/bookings`)
        .set(as(manager))
        .send({ artistId, eventId, status: 'CONFIRMED', feeMinor: 30000 })
        .expect(201)
    ).body;
    expect(b.scheduleItem).toBeNull(); // no set times yet
    expect(b.financeEntry).not.toBeNull();
    await http()
      .delete(`${talent()}/bookings/${b.id}`)
      .set(as(manager))
      .expect(200);
    const fees = await http()
      .get(`${finance()}/entries?eventId=${eventId}`)
      .set(as(manager))
      .expect(200);
    expect(fees.body.some((e: any) => e.amountMinor === 30000)).toBe(false);
    await http()
      .patch(`${talent()}/bookings/${b.id}`)
      .set(as(manager))
      .send({ status: 'OFFERED' })
      .expect(404);
  });
});
