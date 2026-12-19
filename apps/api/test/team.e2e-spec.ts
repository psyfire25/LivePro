import { INestApplication } from '@nestjs/common';
const request = require('supertest');
import { as, createTestApp, uid } from './helpers';
import type { PrismaService } from '../prisma/prisma.service';

/** Members, invite links and workspace settings. */
describe('Team and settings (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let http: () => any;
  const director = uid('director');
  const manager = uid('manager');
  const staff = uid('staff');
  const newbie = uid('newbie');
  const another = uid('another');
  const outsider = uid('outsider');
  let ws: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    http = () => request(app.getHttpServer());
    ws = (
      await http()
        .post('/workspaces')
        .set(as(director))
        .send({ name: 'Crew', modules: ['PRODUCTION', 'STAFFING'] })
        .expect(201)
    ).body.id;
    for (const u of [manager, staff, newbie, another, outsider]) {
      await http().get('/me').set(as(u)).expect(200);
    }
    for (const [u, role] of [
      [manager, 'MANAGER'],
      [staff, 'STAFF'],
    ]) {
      await http()
        .post(`/workspaces/${ws}/members`)
        .set(as(director))
        .send({ userId: u, role })
        .expect(201);
    }
  });
  afterAll(() => app.close());

  it('lists members with names to anyone in the workspace', async () => {
    const res = await http()
      .get(`/workspaces/${ws}/members`)
      .set(as(staff))
      .expect(200);
    expect(res.body.map((m: any) => [m.userId, m.role])).toEqual([
      [director, 'DIRECTOR'],
      [manager, 'MANAGER'],
      [staff, 'STAFF'],
    ]);
    expect(res.body[0].email).toBe(`${director}@test.local`);
    await http().get(`/workspaces/${ws}/members`).set(as(outsider)).expect(404);
  });

  it('managers cannot touch directors, and the last director stays', async () => {
    await http()
      .patch(`/workspaces/${ws}/members/${director}`)
      .set(as(manager))
      .send({ role: 'STAFF' })
      .expect(403);
    // The old add-member endpoint follows the same rules.
    await http()
      .post(`/workspaces/${ws}/members`)
      .set(as(manager))
      .send({ userId: director, role: 'STAFF' })
      .expect(403);
    await http()
      .delete(`/workspaces/${ws}/members/${director}`)
      .set(as(manager))
      .expect(403);
    await http()
      .patch(`/workspaces/${ws}/members/${staff}`)
      .set(as(manager))
      .send({ role: 'MANAGER' })
      .expect(403);
    await http()
      .patch(`/workspaces/${ws}/members/${staff}`)
      .set(as(manager))
      .send({ role: 'LEAD' })
      .expect(200);
    await http()
      .patch(`/workspaces/${ws}/members/${director}`)
      .set(as(director))
      .send({ role: 'MANAGER' })
      .expect(400);
    await http()
      .delete(`/workspaces/${ws}/members/me`)
      .set(as(director))
      .expect(400);
    await http()
      .patch(`/workspaces/${ws}/members/${staff}`)
      .set(as(staff))
      .send({ role: 'DIRECTOR' })
      .expect(403);
  });

  it('invite links work once, for the role they were made with', async () => {
    await http()
      .post(`/workspaces/${ws}/invites`)
      .set(as(staff))
      .send({ role: 'STAFF' })
      .expect(403);
    await http()
      .post(`/workspaces/${ws}/invites`)
      .set(as(manager))
      .send({ role: 'DIRECTOR' })
      .expect(403);
    const inv = (
      await http()
        .post(`/workspaces/${ws}/invites`)
        .set(as(manager))
        .send({ role: 'LEAD', label: 'Sam (sound)' })
        .expect(201)
    ).body;
    expect(inv.token).toHaveLength(32);
    const stored = await prisma.invitation.findUniqueOrThrow({
      where: { id: inv.id },
    });
    expect(stored.tokenHash).not.toContain(inv.token);

    const pending = await http()
      .get(`/workspaces/${ws}/invites`)
      .set(as(manager))
      .expect(200);
    expect(pending.body.map((i: any) => i.label)).toEqual(['Sam (sound)']);
    expect(pending.body[0].token).toBeUndefined();

    const preview = await http()
      .get(`/invites/${inv.token}`)
      .set(as(newbie))
      .expect(200);
    expect(preview.body).toMatchObject({
      workspace: { id: ws, name: 'Crew' },
      role: 'LEAD',
      status: 'open',
    });
    await http().get('/invites/not-a-real-token').set(as(newbie)).expect(404);

    const joined = await http()
      .post(`/invites/${inv.token}/accept`)
      .set(as(newbie))
      .expect(201);
    expect(joined.body).toEqual({ workspaceId: ws, role: 'LEAD' });
    await http().get(`/workspaces/${ws}`).set(as(newbie)).expect(200);

    // Used: no one else gets in with it.
    await http()
      .post(`/invites/${inv.token}/accept`)
      .set(as(another))
      .expect(410);
    expect(
      (await http().get(`/invites/${inv.token}`).set(as(another))).body.status,
    ).toBe('used');
    // Joining twice is harmless.
    await http()
      .post(`/invites/${inv.token}/accept`)
      .set(as(newbie))
      .expect(201);
  });

  it('expired and revoked links do not work', async () => {
    const inv = (
      await http()
        .post(`/workspaces/${ws}/invites`)
        .set(as(director))
        .send({ role: 'MANAGER' })
        .expect(201)
    ).body;
    await prisma.invitation.update({
      where: { id: inv.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(
      (await http().get(`/invites/${inv.token}`).set(as(another))).body.status,
    ).toBe('expired');
    await http()
      .post(`/invites/${inv.token}/accept`)
      .set(as(another))
      .expect(410);

    const inv2 = (
      await http()
        .post(`/workspaces/${ws}/invites`)
        .set(as(director))
        .send({ role: 'STAFF' })
        .expect(201)
    ).body;
    await http()
      .delete(`/workspaces/${ws}/invites/${inv2.id}`)
      .set(as(manager))
      .expect(204);
    await http()
      .post(`/invites/${inv2.token}/accept`)
      .set(as(another))
      .expect(404);
  });

  it('members can leave, and managers remove staff', async () => {
    await http()
      .delete(`/workspaces/${ws}/members/me`)
      .set(as(newbie))
      .expect(204);
    await http().get(`/workspaces/${ws}`).set(as(newbie)).expect(404);
    await http()
      .delete(`/workspaces/${ws}/members/${staff}`)
      .set(as(manager))
      .expect(204);
    await http()
      .delete(`/workspaces/${ws}/members/${staff}`)
      .set(as(manager))
      .expect(404);
  });

  it('renames, sets currency and switches modules', async () => {
    await http()
      .patch(`/workspaces/${ws}`)
      .set(as(manager))
      .send({ currency: 'eur' })
      .expect(400);
    const res = await http()
      .patch(`/workspaces/${ws}`)
      .set(as(manager))
      .send({ name: '  Crew HQ ', currency: 'EUR' })
      .expect(200);
    expect(res.body).toMatchObject({ name: 'Crew HQ', currency: 'EUR' });

    await http()
      .put(`/workspaces/${ws}/modules`)
      .set(as(manager))
      .send({ modules: ['PRODUCTION'] })
      .expect(403);
    await http()
      .put(`/workspaces/${ws}/modules`)
      .set(as(director))
      .send({ modules: [] })
      .expect(400);
    const off = await http()
      .put(`/workspaces/${ws}/modules`)
      .set(as(director))
      .send({ modules: ['PRODUCTION', 'TRADERS'] })
      .expect(200);
    expect(off.body.modules.sort()).toEqual(['PRODUCTION', 'TRADERS']);
    await http()
      .get(`/workspaces/${ws}/traders/settings`)
      .set(as(director))
      .expect(200);
    const on = await http()
      .put(`/workspaces/${ws}/modules`)
      .set(as(director))
      .send({ modules: ['PRODUCTION', 'STAFFING'] })
      .expect(200);
    expect(on.body.modules.sort()).toEqual(['PRODUCTION', 'STAFFING']);
    await http()
      .get(`/workspaces/${ws}/traders/settings`)
      .set(as(director))
      .expect(404);
  });

  it('only directors delete a workspace, and it takes its event shifts', async () => {
    const ev = (
      await http()
        .post('/events')
        .set(as(manager))
        .send({
          name: 'Gig',
          type: 'CONCERT',
          startAt: new Date(Date.now() + 86400_000).toISOString(),
          endAt: new Date(Date.now() + 90000_000).toISOString(),
          workspaceId: ws,
        })
        .expect(201)
    ).body.id;
    await prisma.shift.create({
      data: {
        userId: manager,
        eventId: ev,
        role: 'Crew',
        startAt: new Date(),
        endAt: new Date(Date.now() + 3600_000),
      },
    });
    await http().delete(`/workspaces/${ws}`).set(as(manager)).expect(403);
    await http().delete(`/workspaces/${ws}`).set(as(director)).expect(204);
    await http().get(`/workspaces/${ws}`).set(as(director)).expect(404);
    expect(await prisma.shift.count({ where: { userId: manager } })).toBe(0);
    expect(await prisma.invitation.count({ where: { workspaceId: ws } })).toBe(
      0,
    );
  });
});
