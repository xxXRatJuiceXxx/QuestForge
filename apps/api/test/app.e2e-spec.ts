import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
        .get('/')
        .expect(404)
  });

  it('/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200)
        .expect({ status: 'ok' });
  });

  it('/users (GET)', () => {
    return request(app.getHttpServer())
      .get('/users')
      .expect(200)
        .expect([
          {
            "id": "demo-user",
            "displayName": "Игрок"
          }
        ]);
  });

  it(`/users/demo-user (GET)`, () => {
    return request(app.getHttpServer())
      .get('/users/demo-user')
      .expect(200)
        .expect(
          {
            "id": "demo-user",
            "displayName": "Игрок"
          }
        );
  });

  it(`/users/demo (GET)`, () => {
    return request(app.getHttpServer())
      .get('/users/demo')
      .expect(404)
  });

  afterEach(async () => {
    await app.close();
  });
});
