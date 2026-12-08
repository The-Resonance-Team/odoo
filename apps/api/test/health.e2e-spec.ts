import 'reflect-metadata';
import { NodeAdapter, type NestNodeApplication } from '@nestjs/platform-node';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { DatabaseHealthIndicator } from '../src/health/database.health';

/**
 * Boots the real AppModule on the Node adapter, with the database indicator
 * stubbed so the suite needs no Postgres. The routes still pass through the
 * real global guards, throttler and Terminus pipeline.
 */
const bootEnv = {
  NODE_ENV: 'test',
  WEB_ORIGIN: 'http://localhost:3001',
  DATABASE_URL: 'postgresql://fake:fake@localhost:5432/fake',
  SHADOW_DATABASE_URL: 'postgresql://fake:fake@localhost:5432/fake_shadow',
  S3_ENDPOINT: 'https://example.invalid',
  S3_BUCKET: 'fake-bucket',
  AWS_ACCESS_KEY_ID: 'fake-key',
  AWS_SECRET_ACCESS_KEY: 'fake-secret',
  OBSERVE_APP_KEY: '',
  OBSERVE_APP_SECRET: '',
};

const touchedKeys = Object.keys(bootEnv);
const originalEnv = Object.fromEntries(touchedKeys.map((key) => [key, process.env[key]])) as Record<
  string,
  string | undefined
>;

let app: NestNodeApplication;

beforeAll(async () => {
  Object.assign(process.env, bootEnv);
  // AppModule evaluates ConfigModule.forRoot at import time, so the env above
  // must be set before the dynamic import.
  const { AppModule } = await import('../src/app.module');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(DatabaseHealthIndicator)
    .useValue({
      isHealthy: async (key: string) => ({ [key]: { status: 'up' } }),
    })
    .compile();
  app = moduleRef.createNestApplication<NestNodeApplication>(new NodeAdapter());
  await app.init();
});

afterAll(async () => {
  await app?.close();
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('health HTTP surface', () => {
  test('GET /health/live answers 200 without touching a dependency', async () => {
    const response = await app.inject('/health/live');

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: 'ok', error: {} });
  });

  test('GET /health/ready answers 200 with the database indicator up', async () => {
    const response = await app.inject('/health/ready');

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: 'ok',
      details: { database: { status: 'up' } },
    });
  });

  test('the Swagger document still builds and lists both health routes', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('Odoo Rewrite API').setVersion('0.1').build(),
    );

    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining(['/health/live', '/health/ready']),
    );
  });
});
