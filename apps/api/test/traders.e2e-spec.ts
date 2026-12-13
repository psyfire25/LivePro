import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
const request = require('supertest');
import { as, createTestApp, uid } from './helpers';

/** Traders: menu, stock and the till, against a real database. */
describe('Traders (e2e)', () => {
  let app: INestApplication;
  let http: () => any;
  const owner = uid('owner');
  const lead = uid('lead');
  const staff = uid('staff');
  const outsider = uid('outsider');
  let ws: string;
  let base: string;
  let buns: string;
  let patties: string;
  let burger: string;
  let chips: string;

  const stockOf = async (id: string) => {
    const res = await http().get(`${base}/stock`).set(as(owner)).expect(200);
    return res.body.find((s: any) => s.id === id);
  };
  const order = (items: any[], extra: Record<string, unknown> = {}): any => ({
    id: randomUUID(),
    payment: 'CARD',
    items,
    ...extra,
  });

  beforeAll(async () => {
    ({ app } = await createTestApp());
    http = () => request(app.getHttpServer());

    const res = await http()
      .post('/workspaces')
      .set(as(owner))
      .send({ name: 'Burger Van', modules: ['TRADERS'] })
      .expect(201);
    ws = res.body.id;
    base = `/workspaces/${ws}/traders`;

    for (const [user, role] of [
      [lead, 'LEAD'],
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

    buns = (
      await http()
        .post(`${base}/stock`)
        .set(as(owner))
        .send({ name: 'Buns', quantity: 100, lowAt: 10 })
        .expect(201)
    ).body.id;
    patties = (
      await http()
        .post(`${base}/stock`)
        .set(as(owner))
        .send({ name: 'Patties', quantity: 3, lowAt: 5 })
        .expect(201)
    ).body.id;
    const cat = await http()
      .post(`${base}/menu/categories`)
      .set(as(owner))
      .send({ name: 'Mains' })
      .expect(201);
    burger = (
      await http()
        .post(`${base}/menu/items`)
        .set(as(owner))
        .send({
          name: 'Burger',
          priceMinor: 850,
          categoryId: cat.body.id,
          ingredients: [
            { stockItemId: buns, quantity: 1 },
            { stockItemId: patties, quantity: 1 },
          ],
        })
        .expect(201)
    ).body.id;
    chips = (
      await http()
        .post(`${base}/menu/items`)
        .set(as(owner))
        .send({ name: 'Chips', priceMinor: 350 })
        .expect(201)
    ).body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('is invisible to workspaces without the module and to outsiders', async () => {
    const other = await http()
      .post('/workspaces')
      .set(as(owner))
      .send({ name: 'Production only' })
      .expect(201);
    await http()
      .get(`/workspaces/${other.body.id}/traders/menu`)
      .set(as(owner))
      .expect(404);
    await http().get(`${base}/menu`).set(as(outsider)).expect(404);
    await http().get(`${base}/orders`).set(as(outsider)).expect(404);
  });

  it('lets staff read the menu but only managers change it', async () => {
    const menu = await http().get(`${base}/menu`).set(as(staff)).expect(200);
    expect(menu.body.categories).toHaveLength(1);
    expect(menu.body.items.map((i: any) => i.name).sort()).toEqual([
      'Burger',
      'Chips',
    ]);
    const b = menu.body.items.find((i: any) => i.id === burger);
    expect(b.ingredients).toHaveLength(2);

    await http()
      .post(`${base}/menu/items`)
      .set(as(staff))
      .send({ name: 'Hack', priceMinor: 1 })
      .expect(403);
    await http()
      .patch(`${base}/menu/items/${burger}`)
      .set(as(lead))
      .send({ priceMinor: 1 })
      .expect(403);
    // Leads may mark things sold out.
    await http()
      .patch(`${base}/menu/items/${chips}`)
      .set(as(lead))
      .send({ available: false })
      .expect(200);
    await http()
      .patch(`${base}/menu/items/${chips}`)
      .set(as(lead))
      .send({ available: true })
      .expect(200);
  });

  it('rejects ingredients from another workspace', async () => {
    const other = await http()
      .post('/workspaces')
      .set(as(outsider))
      .send({ name: 'Rival', modules: ['TRADERS'] })
      .expect(201);
    const theirStock = await http()
      .post(`/workspaces/${other.body.id}/traders/stock`)
      .set(as(outsider))
      .send({ name: 'Secret sauce' })
      .expect(201);
    await http()
      .patch(`${base}/menu/items/${chips}`)
      .set(as(owner))
      .send({ ingredients: [{ stockItemId: theirStock.body.id, quantity: 1 }] })
      .expect(400);
  });

  it('records a sale once, prices it from the menu and takes stock', async () => {
    const o = order(
      [
        { menuItemId: burger, quantity: 2, unitPriceMinor: 1 },
        { menuItemId: chips, quantity: 1, notes: 'extra salt' },
      ],
      { customerName: 'Sam' },
    );
    const first = await http()
      .post(`${base}/orders`)
      .set(as(staff))
      .send(o)
      .expect(201);
    expect(first.body.totalMinor).toBe(2 * 850 + 350);
    expect(first.body.status).toBe('OPEN');
    expect(first.body.items).toHaveLength(2);

    const again = await http()
      .post(`${base}/orders`)
      .set(as(staff))
      .send(o)
      .expect(200);
    expect(again.body.number).toBe(first.body.number);

    expect((await stockOf(buns)).quantity).toBe(98);
    const p = await stockOf(patties);
    expect(p.quantity).toBe(1);
    expect(p.low).toBe(true);
  });

  it('never refuses a sale for lack of stock', async () => {
    await http()
      .post(`${base}/orders`)
      .set(as(staff))
      .send(order([{ menuItemId: burger, quantity: 3 }]))
      .expect(201);
    expect((await stockOf(patties)).quantity).toBe(-2);
  });

  it('syncs offline orders one by one', async () => {
    const dup = order([{ menuItemId: chips, quantity: 1 }]);
    await http().post(`${base}/orders`).set(as(staff)).send(dup).expect(201);
    const fresh = order([{ menuItemId: chips, quantity: 2 }], {
      placedAt: new Date(Date.now() - 3_600_000).toISOString(),
    });
    const bad = order([{ menuItemId: 'nope', quantity: 1 }]);

    const res = await http()
      .post(`${base}/orders/sync`)
      .set(as(staff))
      .send({ orders: [dup, fresh, bad] })
      .expect(200);
    expect(res.body.results.map((r: any) => r.status)).toEqual([
      'duplicate',
      'created',
      'rejected',
    ]);

    const list = await http().get(`${base}/orders`).set(as(staff)).expect(200);
    const stored = list.body.find((x: any) => x.id === fresh.id);
    expect(new Date(stored.placedAt).getTime()).toBe(
      new Date(fresh.placedAt).getTime(),
    );
  });

  it("refuses to reuse another workspace's order id", async () => {
    const o = order([{ menuItemId: chips, quantity: 1 }]);
    await http().post(`${base}/orders`).set(as(staff)).send(o).expect(201);
    const rival = await http()
      .post('/workspaces')
      .set(as(outsider))
      .send({ name: 'Rival 2', modules: ['TRADERS'] })
      .expect(201);
    // The id check comes first, so nothing about the other workspace leaks.
    await http()
      .post(`/workspaces/${rival.body.id}/traders/orders`)
      .set(as(outsider))
      .send(o)
      .expect(409);
  });

  it('runs the kitchen flow and restocks on cancel', async () => {
    const o = order([{ menuItemId: burger, quantity: 1 }]);
    await http().post(`${base}/orders`).set(as(staff)).send(o).expect(201);
    const before = (await stockOf(buns)).quantity;

    await http()
      .patch(`${base}/orders/${o.id}/status`)
      .set(as(staff))
      .send({ status: 'PREPARING' })
      .expect(200);
    const kitchen = await http()
      .get(`${base}/orders?status=OPEN,PREPARING`)
      .set(as(staff))
      .expect(200);
    expect(kitchen.body.find((x: any) => x.id === o.id).status).toBe(
      'PREPARING',
    );

    await http()
      .patch(`${base}/orders/${o.id}/status`)
      .set(as(staff))
      .send({ status: 'CANCELLED' })
      .expect(403);
    await http()
      .patch(`${base}/orders/${o.id}/status`)
      .set(as(lead))
      .send({ status: 'CANCELLED' })
      .expect(200);
    expect((await stockOf(buns)).quantity).toBe(before + 1);

    await http()
      .patch(`${base}/orders/${o.id}/status`)
      .set(as(lead))
      .send({ status: 'OPEN' })
      .expect(400);
  });

  it('keeps sold items in history after the menu item is deleted', async () => {
    const special = await http()
      .post(`${base}/menu/items`)
      .set(as(owner))
      .send({ name: 'Special', priceMinor: 999 })
      .expect(201);
    const o = order([{ menuItemId: special.body.id, quantity: 1 }]);
    await http().post(`${base}/orders`).set(as(staff)).send(o).expect(201);
    await http()
      .delete(`${base}/menu/items/${special.body.id}`)
      .set(as(owner))
      .expect(200);

    const list = await http().get(`${base}/orders`).set(as(staff)).expect(200);
    const item = list.body.find((x: any) => x.id === o.id).items[0];
    expect(item).toMatchObject({
      name: 'Special',
      unitPriceMinor: 999,
      menuItemId: null,
    });

    // An offline sale of the deleted item still syncs, using the till's snapshot.
    const late = order([
      {
        menuItemId: special.body.id,
        quantity: 1,
        name: 'Special',
        unitPriceMinor: 999,
      },
    ]);
    const res = await http()
      .post(`${base}/orders/sync`)
      .set(as(staff))
      .send({ orders: [late] })
      .expect(200);
    expect(res.body.results[0].status).toBe('created');
  });

  it('gives concurrent orders unique consecutive numbers', async () => {
    const orders = Array.from({ length: 8 }, () =>
      order([{ menuItemId: chips, quantity: 1 }]),
    );
    const res = await Promise.all(
      orders.map((o) => http().post(`${base}/orders`).set(as(staff)).send(o)),
    );
    const numbers = res
      .map((r: any) => r.body.number)
      .sort((a: number, b: number) => a - b);
    expect(new Set(numbers).size).toBe(8);
    expect(numbers[7] - numbers[0]).toBe(7);
  });

  it('records stock adjustments; leads may restock, staff may not', async () => {
    await http()
      .post(`${base}/stock/${patties}/adjust`)
      .set(as(staff))
      .send({ delta: 50, reason: 'RESTOCK' })
      .expect(403);
    const res = await http()
      .post(`${base}/stock/${patties}/adjust`)
      .set(as(lead))
      .send({ delta: 50, reason: 'RESTOCK' })
      .expect(201);
    expect(res.body.low).toBe(false);
    await http()
      .post(`${base}/stock/${patties}/adjust`)
      .set(as(lead))
      .send({ delta: 1, reason: 'SALE' })
      .expect(400);
    const moves = await http()
      .get(`${base}/stock/${patties}/movements`)
      .set(as(lead))
      .expect(200);
    expect(moves.body[0]).toMatchObject({ delta: 50, reason: 'RESTOCK' });
    expect(moves.body.some((m: any) => m.reason === 'SALE')).toBe(true);
  });

  it('reports sales to managers, leaving out cancelled orders', async () => {
    await http().get(`${base}/reports/sales`).set(as(staff)).expect(403);
    const res = await http()
      .get(`${base}/reports/sales`)
      .set(as(owner))
      .expect(200);
    const list = await http()
      .get(`${base}/orders?limit=500`)
      .set(as(owner))
      .expect(200);
    const live = list.body.filter((o: any) => o.status !== 'CANCELLED');
    expect(res.body.orderCount).toBe(live.length);
    expect(res.body.revenueMinor).toBe(
      live.reduce((s: number, o: any) => s + o.totalMinor, 0),
    );
    expect(res.body.currency).toBe('GBP');
    expect(res.body.topItems[0].name).toBe('Chips');
    expect(res.body.byPayment[0].payment).toBe('CARD');
    expect(res.body.byHour.length).toBeGreaterThanOrEqual(2);

    await http()
      .get(`${base}/reports/sales?from=2027-01-02&to=2027-01-01`)
      .set(as(owner))
      .expect(400);
  });
});
