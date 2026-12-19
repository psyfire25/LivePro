import { INestApplication } from '@nestjs/common';
const request = require('supertest');
import { as, createTestApp, uid } from './helpers';

/** Editing and deleting events, stages, tasks, shifts and requests. */
describe('Editing (e2e)', () => {
  let app: INestApplication;
  let http: () => any;
  const director = uid('director');
  const manager = uid('manager');
  const lead = uid('lead');
  const staff = uid('staff');
  const outsider = uid('outsider');
  let ws: string;
  let eventId: string;
  const base = Date.now() + 86400_000;
  const hour = (h: number) => new Date(base + h * 3600_000).toISOString();

  beforeAll(async () => {
    ({ app } = await createTestApp());
    http = () => request(app.getHttpServer());
    ws = (
      await http()
        .post('/workspaces')
        .set(as(director))
        .send({
          name: 'Editors',
          modules: ['PRODUCTION', 'STAFFING', 'TALENT', 'FINANCE'],
        })
        .expect(201)
    ).body.id;
    for (const [u, role] of [
      [manager, 'MANAGER'],
      [lead, 'LEAD'],
      [staff, 'STAFF'],
    ]) {
      await http().get('/me').set(as(u)).expect(200);
      await http()
        .post(`/workspaces/${ws}/members`)
        .set(as(director))
        .send({ userId: u, role })
        .expect(201);
    }
    await http().get('/me').set(as(outsider)).expect(200);
    eventId = (
      await http()
        .post('/events')
        .set(as(manager))
        .send({
          name: 'Draft',
          type: 'CONCERT',
          startAt: hour(0),
          endAt: hour(4),
          workspaceId: ws,
        })
        .expect(201)
    ).body.id;
  });
  afterAll(() => app.close());

  it('rejects events that end before they start', async () => {
    await http()
      .post('/events')
      .set(as(manager))
      .send({
        name: 'Backwards',
        type: 'CONCERT',
        startAt: hour(4),
        endAt: hour(1),
        workspaceId: ws,
      })
      .expect(400);
    await http()
      .patch(`/events/${eventId}`)
      .set(as(manager))
      .send({ endAt: hour(-1) })
      .expect(400);
  });

  it('managers edit events; staff and outsiders cannot', async () => {
    await http()
      .patch(`/events/${eventId}`)
      .set(as(staff))
      .send({ name: 'Nope' })
      .expect(403);
    await http()
      .patch(`/events/${eventId}`)
      .set(as(outsider))
      .send({ name: 'Nope' })
      .expect(404);
    const res = await http()
      .patch(`/events/${eventId}`)
      .set(as(manager))
      .send({ name: 'Spring Concert', location: 'Hoxton Hall', endAt: hour(5) })
      .expect(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        name: 'Spring Concert',
        location: 'Hoxton Hall',
        endAt: hour(5),
      }),
    );
  });

  it('edits and deletes stages; their tasks keep going without one', async () => {
    const stage = (
      await http()
        .post(`/events/${eventId}/stages`)
        .set(as(manager))
        .send({ name: 'Main' })
        .expect(201)
    ).body;
    const renamed = await http()
      .patch(`/events/${eventId}/stages/${stage.id}`)
      .set(as(manager))
      .send({ name: 'Main Stage', notes: 'Truss' })
      .expect(200);
    expect(renamed.body.name).toBe('Main Stage');
    const task = (
      await http()
        .post(`/events/${eventId}/tasks`)
        .set(as(lead))
        .send({ title: 'Rig', stageId: stage.id })
        .expect(201)
    ).body;
    await http()
      .delete(`/events/${eventId}/stages/${stage.id}`)
      .set(as(lead))
      .expect(403);
    await http()
      .delete(`/events/${eventId}/stages/${stage.id}`)
      .set(as(manager))
      .expect(200);
    const tasks = await http()
      .get(`/events/${eventId}/tasks`)
      .set(as(staff))
      .expect(200);
    expect(tasks.body.find((t: any) => t.id === task.id).stageId).toBeNull();
  });

  it('leads edit and delete tasks', async () => {
    const task = (
      await http()
        .post(`/events/${eventId}/tasks`)
        .set(as(lead))
        .send({ title: 'Book PA', dueAt: hour(-20) })
        .expect(201)
    ).body;
    await http()
      .patch(`/events/${eventId}/tasks/${task.id}`)
      .set(as(staff))
      .send({ title: 'x' })
      .expect(403);
    const edited = await http()
      .patch(`/events/${eventId}/tasks/${task.id}`)
      .set(as(lead))
      .send({
        title: 'Book PA and lights',
        priority: 'HIGH',
        dueAt: null,
        description: 'Two quotes',
      })
      .expect(200);
    expect(edited.body).toEqual(
      expect.objectContaining({
        title: 'Book PA and lights',
        priority: 'HIGH',
        dueAt: null,
        description: 'Two quotes',
      }),
    );
    await http()
      .patch(`/events/${eventId}/tasks/${task.id}`)
      .set(as(lead))
      .send({ stageId: 'nope' })
      .expect(404);
    await http()
      .delete(`/events/${eventId}/tasks/${task.id}`)
      .set(as(lead))
      .expect(200);
    await http()
      .delete(`/events/${eventId}/tasks/${task.id}`)
      .set(as(lead))
      .expect(404);
  });

  it('managers edit and delete shifts at their events', async () => {
    const shift = (
      await http()
        .post('/staffing/shifts')
        .set(as(manager))
        .send({
          userId: staff,
          eventId,
          role: 'Steward',
          startAt: hour(0),
          endAt: hour(4),
        })
        .expect(201)
    ).body;
    await http()
      .patch(`/staffing/shifts/${shift.id}`)
      .set(as(staff))
      .send({ role: 'Boss' })
      .expect(403);
    await http()
      .patch(`/staffing/shifts/${shift.id}`)
      .set(as(outsider))
      .send({ role: 'x' })
      .expect(404);
    await http()
      .patch(`/staffing/shifts/${shift.id}`)
      .set(as(manager))
      .send({ endAt: hour(-1) })
      .expect(400);
    await http()
      .patch(`/staffing/shifts/${shift.id}`)
      .set(as(manager))
      .send({ userId: lead })
      .expect(403);
    const moved = await http()
      .patch(`/staffing/shifts/${shift.id}`)
      .set(as(manager))
      .send({ role: 'Head steward', startAt: hour(1) })
      .expect(200);
    expect(moved.body).toEqual(
      expect.objectContaining({ role: 'Head steward', startAt: hour(1) }),
    );
    await http()
      .delete(`/staffing/shifts/${shift.id}`)
      .set(as(manager))
      .expect(200);

    // A personal shift (no event) belongs to its owner alone.
    const own = (
      await http()
        .post('/staffing/shifts')
        .set(as(staff))
        .send({
          userId: staff,
          role: 'Day job',
          startAt: hour(10),
          endAt: hour(12),
        })
        .expect(201)
    ).body;
    await http()
      .delete(`/staffing/shifts/${own.id}`)
      .set(as(manager))
      .expect(404);
    await http()
      .delete(`/staffing/shifts/${own.id}`)
      .set(as(staff))
      .expect(200);
  });

  it('leads withdraw staffing requests', async () => {
    const req = (
      await http()
        .post('/staffing/requests')
        .set(as(lead))
        .send({ eventId, role: 'Runners', quantity: 2 })
        .expect(201)
    ).body;
    await http()
      .delete(`/staffing/requests/${req.id}`)
      .set(as(staff))
      .expect(403);
    await http()
      .delete(`/staffing/requests/${req.id}`)
      .set(as(lead))
      .expect(200);
  });

  it('only directors delete events; unpaid fees go, paid ones and other entries stay', async () => {
    const artist = (
      await http()
        .post(`/workspaces/${ws}/talent/artists`)
        .set(as(manager))
        .send({ name: 'Band' })
        .expect(201)
    ).body.id;
    for (const fee of [1000, 2000]) {
      await http()
        .post(`/workspaces/${ws}/talent/bookings`)
        .set(as(manager))
        .send({ artistId: artist, eventId, status: 'CONFIRMED', feeMinor: fee })
        .expect(201);
    }
    const fin = `/workspaces/${ws}/finance`;
    const fees = (
      await http()
        .get(`${fin}/entries?eventId=${eventId}`)
        .set(as(manager))
        .expect(200)
    ).body;
    const paid = fees.find((e: any) => e.amountMinor === 2000);
    await http()
      .patch(`${fin}/entries/${paid.id}`)
      .set(as(manager))
      .send({ paid: true })
      .expect(200);
    const hire = (
      await http()
        .post(`${fin}/entries`)
        .set(as(manager))
        .send({
          kind: 'EXPENSE',
          category: 'VENUE',
          description: 'Hire',
          amountMinor: 500,
          date: hour(0),
          eventId,
        })
        .expect(201)
    ).body;
    await http()
      .post('/staffing/shifts')
      .set(as(manager))
      .send({
        userId: staff,
        eventId,
        role: 'Bar',
        startAt: hour(0),
        endAt: hour(2),
      })
      .expect(201);

    await http().delete(`/events/${eventId}`).set(as(manager)).expect(403);
    await http().delete(`/events/${eventId}`).set(as(director)).expect(200);
    await http().get(`/events/${eventId}`).set(as(director)).expect(404);

    const left = (
      await http().get(`${fin}/entries`).set(as(director)).expect(200)
    ).body;
    expect(left.map((e: any) => e.id).sort()).toEqual(
      [paid.id, hire.id].sort(),
    );
    expect(left.every((e: any) => e.eventId === null)).toBe(true);
    const shifts = (
      await http().get('/staffing/shifts?userId=me').set(as(staff)).expect(200)
    ).body;
    expect(shifts).toHaveLength(0);
  });
});
