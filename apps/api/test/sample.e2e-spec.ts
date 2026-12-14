import { INestApplication } from '@nestjs/common';
const request = require('supertest');
import { as, createTestApp, uid } from './helpers';

/** The "try it with sample data" workspace. */
describe('Sample workspace (e2e)', () => {
  let app: INestApplication;
  let http: () => any;
  const me = uid('sampler');
  const other = uid('other');

  beforeAll(async () => {
    ({ app } = await createTestApp());
    http = () => request(app.getHttpServer());
  });
  afterAll(() => app.close());

  it('builds a full workspace once per person', async () => {
    const first = await http()
      .post('/workspaces/sample')
      .set(as(me))
      .expect(200);
    expect(first.body).toEqual(
      expect.objectContaining({
        name: 'Hoxton Live (sample)',
        role: 'DIRECTOR',
        currency: 'GBP',
      }),
    );
    expect(first.body.modules).toEqual(
      expect.arrayContaining([
        'PRODUCTION',
        'STAFFING',
        'TALENT',
        'FINANCE',
        'TRADERS',
      ]),
    );
    const again = await http()
      .post('/workspaces/sample')
      .set(as(me))
      .expect(200);
    expect(again.body.id).toBe(first.body.id);
    const mine = await http().get('/workspaces').set(as(me)).expect(200);
    expect(mine.body).toHaveLength(1);

    const ws = first.body.id;
    const events = await http()
      .get(`/events?workspaceId=${ws}`)
      .set(as(me))
      .expect(200);
    expect(events.body).toHaveLength(4);
    const fest = events.body.find(
      (e: any) => e.name === 'Hoxton Winter Weekender',
    );
    const schedule = await http()
      .get(`/events/${fest.id}/schedule`)
      .set(as(me))
      .expect(200);
    expect(schedule.body.filter((s: any) => s.bookingId)).toHaveLength(6);

    const bookings = await http()
      .get(`/workspaces/${ws}/talent/bookings`)
      .set(as(me))
      .expect(200);
    expect(bookings.body).toHaveLength(11);

    const summary = await http()
      .get(`/workspaces/${ws}/finance/events/${fest.id}`)
      .set(as(me))
      .expect(200);
    expect(summary.body.totals.expenseMinor).toBeGreaterThan(0);
    expect(summary.body.lines.length).toBeGreaterThan(5);

    const kitchen = await http()
      .get(`/workspaces/${ws}/traders/orders?status=OPEN,PREPARING,READY`)
      .set(as(me))
      .expect(200);
    expect(kitchen.body).toHaveLength(3);
    const shifts = await http()
      .get('/staffing/shifts?userId=me')
      .set(as(me))
      .expect(200);
    expect(shifts.body).toHaveLength(3);

    // Someone else's sample is their own.
    const theirs = await http()
      .post('/workspaces/sample')
      .set(as(other))
      .expect(200);
    expect(theirs.body.id).not.toBe(ws);
    await http().get(`/workspaces/${ws}`).set(as(other)).expect(404);
  });
});
