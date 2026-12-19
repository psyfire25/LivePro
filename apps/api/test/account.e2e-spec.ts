import { INestApplication } from '@nestjs/common';
const request = require('supertest');
import { as, createTestApp, uid } from './helpers';
import type { PrismaService } from '../prisma/prisma.service';

/** Deleting your own account. */
describe('Account deletion (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let deleted: string[];
  let http: () => any;
  const owner = uid('owner');
  const crew = uid('crew');
  let shared: string;
  let solo: string;

  beforeAll(async () => {
    ({ app, prisma, deletedIdentities: deleted } = await createTestApp());
    http = () => request(app.getHttpServer());
    await http().get('/me').set(as(crew)).expect(200);
    shared = (
      await http()
        .post('/workspaces')
        .set(as(owner))
        .send({ name: 'Shared Co', modules: ['PRODUCTION', 'STAFFING'] })
        .expect(201)
    ).body.id;
    solo = (
      await http()
        .post('/workspaces')
        .set(as(owner))
        .send({ name: 'Just Me' })
        .expect(201)
    ).body.id;
    await http()
      .post(`/workspaces/${shared}/members`)
      .set(as(owner))
      .send({ userId: crew, role: 'STAFF' })
      .expect(201);
  });
  afterAll(() => app.close());

  it('will not leave a team without a director', async () => {
    const plan = await http().get('/me/deletion').set(as(owner)).expect(200);
    expect(plan.body).toEqual({
      deletes: [{ id: solo, name: 'Just Me' }],
      blockers: [{ id: shared, name: 'Shared Co' }],
    });
    const res = await http().delete('/me').set(as(owner)).expect(409);
    expect(res.body.message).toContain('Shared Co');
    await http().get(`/workspaces/${solo}`).set(as(owner)).expect(200);
    expect(deleted).not.toContain(owner);
  });

  it('deletes your data, your solo workspaces and your sign-in', async () => {
    await http()
      .patch(`/workspaces/${shared}/members/${crew}`)
      .set(as(owner))
      .send({ role: 'DIRECTOR' })
      .expect(200);
    const ev = (
      await http()
        .post('/events')
        .set(as(owner))
        .send({
          name: 'Gig',
          type: 'CONCERT',
          startAt: new Date(Date.now() + 86400_000).toISOString(),
          endAt: new Date(Date.now() + 90000_000).toISOString(),
          workspaceId: shared,
        })
        .expect(201)
    ).body.id;
    await prisma.shift.create({
      data: {
        userId: owner,
        eventId: ev,
        role: 'Crew',
        startAt: new Date(),
        endAt: new Date(Date.now() + 3600_000),
      },
    });

    await http().delete('/me').set(as(owner)).expect(204);
    expect(deleted).toContain(owner);
    expect(await prisma.user.findUnique({ where: { id: owner } })).toBeNull();
    expect(
      await prisma.workspace.findUnique({ where: { id: solo } }),
    ).toBeNull();
    expect(await prisma.shift.count({ where: { userId: owner } })).toBe(0);
    expect(
      await prisma.workspaceMember.count({ where: { userId: owner } }),
    ).toBe(0);

    // The team carries on without them.
    const members = await http()
      .get(`/workspaces/${shared}/members`)
      .set(as(crew))
      .expect(200);
    expect(members.body.map((m: any) => m.userId)).toEqual([crew]);
    await http().get(`/events/${ev}`).set(as(crew)).expect(200);
  });
});
