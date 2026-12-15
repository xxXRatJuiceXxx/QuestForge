import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '@api/app.module.js';
import { PrismaService } from '@api/database/prisma.service.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    const [connection] = await prisma.$queryRaw<Array<{ database: string }>>`SELECT current_database() AS database`;

    if (connection?.database !== 'questforge_test') {
      throw new Error('Очистка разрешена только в questforge_test');
    }

    await prisma.user.deleteMany();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer()).get('/').expect(404);
  });

  it('/health (GET)', () => {
    return request(app.getHttpServer()).get('/health').expect(200).expect({ status: 'ok' });
  });

  it('/users (GET)', () => {
    return request(app.getHttpServer())
      .get('/users')
      .expect(200)
      .expect([
        {
          id: 'demo-user',
          displayName: 'Игрок',
        },
      ]);
  });

  it(`/users/demo-user (GET)`, () => {
    return request(app.getHttpServer()).get('/users/demo-user').expect(200).expect({
      id: 'demo-user',
      displayName: 'Игрок',
    });
  });

  it(`/users/demo (GET)`, () => {
    return request(app.getHttpServer()).get('/users/demo').expect(404);
  });

  it('POST /users creates a user that can be retrieved by id', async () => {
    const displayName = 'Следопыт';
    const createdResponse = await request(app.getHttpServer()).post('/users').send({ displayName }).expect(201);

    expect(createdResponse.body).toEqual({
      id: expect.any(String),
      displayName,
    });
    expect(createdResponse.body.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

    await request(app.getHttpServer()).get(`/users/${createdResponse.body.id}`).expect(200).expect(createdResponse.body);

    const usersResponse = await request(app.getHttpServer()).get('/users').expect(200);
    expect(usersResponse.body).toEqual(expect.arrayContaining([createdResponse.body]));
  });

  it('POST /users does not store a client-supplied id', async () => {
    const clientId = 'client-controlled-id';
    const displayName = 'Следопыт';

    await request(app.getHttpServer()).post('/users').send({ id: clientId, displayName }).expect(201);

    await request(app.getHttpServer()).get(`/users/${clientId}`).expect(404);

    const usersResponse = await request(app.getHttpServer()).get('/users').expect(200);
    const createdUser = usersResponse.body.find((user: { displayName: string }) => user.displayName === displayName);
    expect(createdUser).toEqual({ id: expect.any(String), displayName });
    expect(createdUser.id).not.toBe(clientId);
    expect(createdUser.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });

  it('connects to questforge_test through Prisma', async () => {
    const prisma = app.get(PrismaService);
    const [connection] = await prisma.$queryRaw<Array<{ database: string }>>`SELECT current_database() AS database`;
    expect(connection?.database).toBe('questforge_test');
  });

  afterEach(async () => {
    await app.close();
  });
});
