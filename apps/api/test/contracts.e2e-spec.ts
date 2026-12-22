import { INestApplication } from '@nestjs/common';
const request = require('supertest');
import { as, createTestApp, FakeStorage, uid } from './helpers';
import type { PrismaService } from '../prisma/prisma.service';

/** Contract files on bookings: who can touch them, and that none are left behind. */
describe('Contract files (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let storage: FakeStorage;
  let http: () => any;
  const owner = uid('owner');
  const lead = uid('lead');
  const outsider = uid('outsider');
  let ws: string;
  let otherWs: string;
  let artistId: string;
  let eventId: string;

  const make = async (user: string, path: string, body: object) =>
    (await http().post(path).set(as(user)).send(body).expect(201)).body.id;
  const workspace = (user: string) =>
    make(user, '/workspaces', {
      name: 'Promoter',
      modules: ['PRODUCTION', 'TALENT'],
    });
  const event = (w: string) =>
    make(owner, '/events', {
      name: 'Night',
      type: 'CONCERT',
      startAt: new Date(Date.now() + 86400_000).toISOString(),
      endAt: new Date(Date.now() + 90000_000).toISOString(),
      workspaceId: w,
    });
  const artist = (w: string) =>
    make(owner, `/workspaces/${w}/talent/artists`, { name: 'Juno' });
  const booking = (w: string, a: string, e: string) =>
    make(owner, `/workspaces/${w}/talent/bookings`, {
      artistId: a,
      eventId: e,
    });
  const upload = async (w: string, b: string, name = 'Contract.pdf') => {
    const id = await make(
      owner,
      `/workspaces/${w}/talent/bookings/${b}/files`,
      { name, size: 10 },
    );
    const path = storage.lastPath;
    storage.stored.set(path, 1234);
    await http()
      .post(`/workspaces/${w}/talent/files/${id}/complete`)
      .set(as(owner))
      .expect(201);
    return { id, path };
  };

  beforeAll(async () => {
    ({ app, prisma, storage } = await createTestApp());
    http = () => request(app.getHttpServer());
    ws = await workspace(owner);
    otherWs = await workspace(outsider);
    await http().get('/me').set(as(lead)).expect(200);
    await http()
      .post(`/workspaces/${ws}/members`)
      .set(as(owner))
      .send({ userId: lead, role: 'LEAD' })
      .expect(201);
    artistId = await artist(ws);
    eventId = await event(ws);
  });
  afterAll(() => app.close());

  it('lists a file only once it has arrived, with its real size', async () => {
    const b = await booking(ws, artistId, eventId);
    const list = async (user = owner) =>
      (
        await http()
          .get(`/workspaces/${ws}/talent/bookings`)
          .set(as(user))
          .expect(200)
      ).body.find((x: any) => x.id === b).contractFiles;
    const started = (
      await http()
        .post(`/workspaces/${ws}/talent/bookings/${b}/files`)
        .set(as(owner))
        .send({ name: 'Júno / final ✓.PDF', size: 10 })
        .expect(201)
    ).body;
    const path = storage.lastPath;
    expect(path).toMatch(
      new RegExp(`^contracts/${ws}/[0-9a-f-]{36}/J-no-final-\\.pdf$`),
    );
    expect(started.headers['x-content-type']).toBe('application/pdf');
    expect(await list()).toEqual([]);
    const file = `/workspaces/${ws}/talent/files/${started.id}`;
    await http().post(`${file}/complete`).set(as(owner)).expect(400);
    await http().get(`${file}/link`).set(as(owner)).expect(404);

    storage.stored.set(path, 4321);
    await http().post(`${file}/complete`).set(as(owner)).expect(201);
    expect(await list()).toMatchObject([
      { name: 'Júno / final ✓.PDF', size: 4321 },
    ]);
    const link = await http().get(`${file}/link`).set(as(owner)).expect(200);
    expect(link.body.url).toContain(path);
    // Below Manager, contracts are hidden like fees are.
    expect(await list(lead)).toBeNull();
  });

  it('is for managers of that workspace only', async () => {
    const b = await booking(ws, artistId, eventId);
    const { id, path } = await upload(ws, b);
    const body = { name: 'a.pdf', size: 1 };
    for (const [user, w, code] of [
      [lead, ws, 403],
      [outsider, ws, 404],
      [outsider, otherWs, 404],
    ] as const) {
      const t = `/workspaces/${w}/talent`;
      await http()
        .post(`${t}/bookings/${b}/files`)
        .set(as(user))
        .send(body)
        .expect(code);
      await http().post(`${t}/files/${id}/complete`).set(as(user)).expect(code);
      await http().get(`${t}/files/${id}/link`).set(as(user)).expect(code);
      await http().delete(`${t}/files/${id}`).set(as(user)).expect(code);
    }
    expect(storage.stored.has(path)).toBe(true);
  });

  it('turns away other file types and oversized files', async () => {
    const b = await booking(ws, artistId, eventId);
    for (const body of [
      { name: 'page.html', size: 1 },
      { name: 'x.constructor', size: 1 },
      { name: 'noextension', size: 1 },
      { name: 'a.pdf', size: 20 * 1024 * 1024 + 1 },
      { name: 'a.pdf', size: 0 },
    ]) {
      await http()
        .post(`/workspaces/${ws}/talent/bookings/${b}/files`)
        .set(as(owner))
        .send(body)
        .expect(400);
    }
  });

  it('retries a stored file it could not delete', async () => {
    const b = await booking(ws, artistId, eventId);
    const { id, path } = await upload(ws, b);
    storage.failDeletes = true;
    await http()
      .delete(`/workspaces/${ws}/talent/files/${id}`)
      .set(as(owner))
      .expect(200);
    storage.failDeletes = false;
    await http()
      .get(`/workspaces/${ws}/talent/files/${id}/link`)
      .set(as(owner))
      .expect(404);
    expect(storage.stored.has(path)).toBe(true);
    await upload(ws, b); // any later file work sweeps
    expect(storage.stored.has(path)).toBe(false);
  });

  it('leaves no file behind when its booking goes, however it goes', async () => {
    const w = await workspace(owner);
    const setup = async () => {
      const a = await artist(w);
      const e = await event(w);
      const b = await booking(w, a, e);
      return { a, e, b, ...(await upload(w, b)) };
    };
    const byBooking = await setup();
    const byArtist = await setup();
    const byEvent = await setup();
    const byWorkspace = await setup();
    const gone = async (url: string, f: { id: string; path: string }) => {
      const res = await http().delete(url).set(as(owner));
      expect(res.status).toBeLessThan(300);
      expect(storage.stored.has(f.path)).toBe(false);
      expect(await prisma.contractFile.count({ where: { id: f.id } })).toBe(0);
    };
    await gone(`/workspaces/${w}/talent/bookings/${byBooking.b}`, byBooking);
    await gone(`/workspaces/${w}/talent/artists/${byArtist.a}`, byArtist);
    await gone(`/events/${byEvent.e}`, byEvent);
    await gone(`/workspaces/${w}`, byWorkspace);
  });
});
