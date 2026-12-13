import { INestApplication } from '@nestjs/common';
const request = require('supertest');
import { createTestApp } from './helpers';

describe('App (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await createTestApp());
  });
  afterAll(() => app.close());

  it('GET / is public', () =>
    request(app.getHttpServer()).get('/').expect(200).expect('Hello World!'));

  it.each(['/events', '/workspaces', '/staffing/roster', '/staffing/shifts'])(
    'GET %s needs a token',
    (path) => request(app.getHttpServer()).get(path).expect(401),
  );
});
