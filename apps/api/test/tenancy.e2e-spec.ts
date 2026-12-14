import { INestApplication } from '@nestjs/common';
const request = require('supertest');
import { as, createTestApp, uid } from './helpers';

/** One user must never see or change another workspace's data. */
describe('Tenant isolation (e2e)', () => {
  let app: INestApplication;
  let http: () => any;
  const alice = uid('alice');
  const mallory = uid('mallory');
  const bob = uid('bob');
  let aliceWs: string;
  let eventId: string;

  const event = {
    name: 'Alice Fest',
    type: 'FESTIVAL',
    startAt: '2027-06-01T12:00:00.000Z',
    endAt: '2027-06-01T23:00:00.000Z',
  };

  beforeAll(async () => {
    ({ app } = await createTestApp());
    http = () => request(app.getHttpServer());

    const ws = await http()
      .post('/workspaces')
      .set(as(alice))
      .send({ name: 'Alice Co' })
      .expect(201);
    aliceWs = ws.body.id;

    const ev = await http()
      .post('/events')
      .set(as(alice))
      .send({ ...event, workspaceId: aliceWs })
      .expect(201);
    eventId = ev.body.id;
    expect(ev.body.workspaceId).toBe(aliceWs);
  });
  afterAll(() => app.close());

  it('owner sees their event', async () => {
    const res = await http().get('/events').set(as(alice)).expect(200);
    expect(res.body.map((e: any) => e.id)).toContain(eventId);
    await http().get(`/events/${eventId}`).set(as(alice)).expect(200);
  });

  it('outsider cannot list, read or write it', async () => {
    const res = await http().get('/events').set(as(mallory)).expect(200);
    expect(res.body.map((e: any) => e.id)).not.toContain(eventId);
    await http().get(`/events/${eventId}`).set(as(mallory)).expect(404);
    await http().get(`/events/${eventId}/tasks`).set(as(mallory)).expect(404);
    await http()
      .post(`/events/${eventId}/stages`)
      .set(as(mallory))
      .send({ name: 'Hijack' })
      .expect(404);
    await http()
      .post('/events')
      .set(as(mallory))
      .send({ ...event, workspaceId: aliceWs })
      .expect(404);
  });

  it('outsider cannot add themselves to the workspace', async () => {
    await http()
      .post(`/workspaces/${aliceWs}/members`)
      .set(as(mallory))
      .send({ userId: mallory, role: 'DIRECTOR' })
      .expect(404);
    const list = await http().get('/workspaces').set(as(mallory)).expect(200);
    expect(list.body.map((w: any) => w.id)).not.toContain(aliceWs);
  });

  it('STAFF member can read but not create stages', async () => {
    await http()
      .post(`/workspaces/${aliceWs}/members`)
      .set(as(alice))
      .send({ userId: bob, role: 'STAFF' })
      .expect(201);
    await http().get(`/events/${eventId}/stages`).set(as(bob)).expect(200);
    await http()
      .post(`/events/${eventId}/stages`)
      .set(as(bob))
      .send({ name: 'Side stage' })
      .expect(403);
    await http()
      .post(`/events/${eventId}/stages`)
      .set(as(alice))
      .send({ name: 'Main stage' })
      .expect(201);
  });

  it('notifications are private to their owner', async () => {
    await http()
      .get(`/notifications/user/${alice}`)
      .set(as(mallory))
      .expect(403);
    await http().get('/notifications/user/me/count').set(as(alice)).expect(200);
  });

  it('workspace summaries carry role and modules', async () => {
    const list = await http().get('/workspaces').set(as(alice)).expect(200);
    expect(list.body).toEqual([
      {
        id: aliceWs,
        name: 'Alice Co',
        role: 'DIRECTOR',
        modules: ['PRODUCTION'],
        currency: 'GBP',
      },
    ]);
    const bobView = await http()
      .get(`/workspaces/${aliceWs}`)
      .set(as(bob))
      .expect(200);
    expect(bobView.body.role).toBe('STAFF');
    await http().get(`/workspaces/${aliceWs}`).set(as(mallory)).expect(404);
    const me = await http().get('/me').set(as(alice)).expect(200);
    expect(me.body.id).toBe(alice);
  });

  it('creates a trader workspace with the TRADERS module', async () => {
    const res = await http()
      .post('/workspaces')
      .set(as(mallory))
      .send({ name: 'Mal Burgers', modules: ['TRADERS'] })
      .expect(201);
    expect(res.body.modules).toEqual(['TRADERS']);
    await http()
      .post('/workspaces')
      .set(as(mallory))
      .send({ name: 'Bad', modules: ['NOPE'] })
      .expect(400);
  });

  it('a user with no workspace gets one on first event', async () => {
    const newbie = uid('newbie');
    const res = await http()
      .post('/events')
      .set(as(newbie))
      .send(event)
      .expect(201);
    const ws = await http().get('/workspaces').set(as(newbie)).expect(200);
    expect(ws.body).toHaveLength(1);
    expect(res.body.workspaceId).toBe(ws.body[0].id);
  });

  it('events and shifts come back soonest first', async () => {
    const later = await http()
      .post('/events')
      .set(as(alice))
      .send({
        ...event,
        name: 'Later',
        workspaceId: aliceWs,
        startAt: '2027-08-01T12:00:00.000Z',
        endAt: '2027-08-01T20:00:00.000Z',
      })
      .expect(201);
    const sooner = await http()
      .post('/events')
      .set(as(alice))
      .send({
        ...event,
        name: 'Sooner',
        workspaceId: aliceWs,
        startAt: '2027-05-01T12:00:00.000Z',
        endAt: '2027-05-01T20:00:00.000Z',
      })
      .expect(201);
    const list = await http()
      .get(`/events?workspaceId=${aliceWs}`)
      .set(as(alice))
      .expect(200);
    const names = list.body.map((e: { name: string }) => e.name);
    expect(names.indexOf('Sooner')).toBeLessThan(names.indexOf('Alice Fest'));
    expect(names.indexOf('Alice Fest')).toBeLessThan(names.indexOf('Later'));

    for (const ev of [later.body, sooner.body]) {
      await http()
        .post('/staffing/shifts')
        .set(as(alice))
        .send({
          userId: alice,
          eventId: ev.id,
          role: 'Crew',
          startAt: ev.startAt,
          endAt: ev.endAt,
        })
        .expect(201);
    }
    const shifts = await http()
      .get('/staffing/shifts?userId=me')
      .set(as(alice))
      .expect(200);
    const starts = shifts.body.map((x: { startAt: string }) => x.startAt);
    expect([...starts].sort()).toEqual(starts);
  });

  it('only managers of the workspace can approve staffing requests', async () => {
    const req = await http()
      .post('/staffing/requests')
      .set(as(alice))
      .send({ eventId, role: 'Stewards', quantity: 6, status: 'APPROVED' })
      .expect(201);
    expect(req.body.status).toBe('PENDING');
    const path = `/staffing/requests/${req.body.id}/status`;

    await http()
      .patch(path)
      .set(as(mallory))
      .send({ status: 'APPROVED' })
      .expect(404);
    await http()
      .patch(path)
      .set(as(bob))
      .send({ status: 'APPROVED' })
      .expect(403);
    await http()
      .patch(path)
      .set(as(alice))
      .send({ status: 'MAYBE' })
      .expect(400);
    await http()
      .patch('/staffing/requests/nope/status')
      .set(as(alice))
      .send({ status: 'APPROVED' })
      .expect(404);

    const ok = await http()
      .patch(path)
      .set(as(alice))
      .send({ status: 'APPROVED' })
      .expect(200);
    expect(ok.body.status).toBe('APPROVED');
  });
});
