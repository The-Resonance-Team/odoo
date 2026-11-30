import 'reflect-metadata';
import { OBSERVE_OPTIONS } from '@nestjs/observe';
import type { ObserveOptions } from '@nestjs/observe';
import { Test } from '@nestjs/testing';
import { afterEach, describe, expect, test } from 'bun:test';

const bootEnv = {
  NODE_ENV: 'test',
  WEB_ORIGIN: 'http://localhost:3001',
  DATABASE_URL: 'postgresql://fake:fake@localhost:5432/fake',
  SHADOW_DATABASE_URL: 'postgresql://fake:fake@localhost:5432/fake_shadow',
  S3_ENDPOINT: 'https://example.invalid',
  S3_BUCKET: 'fake-bucket',
  AWS_ACCESS_KEY_ID: 'fake-key',
  AWS_SECRET_ACCESS_KEY: 'fake-secret',
};

const observeKeys = ['OBSERVE_APP_KEY', 'OBSERVE_APP_SECRET'] as const;
const touchedKeys = [...Object.keys(bootEnv), ...observeKeys];
const originalEnv = Object.fromEntries(touchedKeys.map((key) => [key, process.env[key]])) as Record<
  string,
  string | undefined
>;

afterEach(() => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function setEnv(observe?: { appKey?: string; appSecret?: string }): void {
  Object.assign(process.env, bootEnv);
  for (const key of observeKeys) delete process.env[key];
  if (observe?.appKey !== undefined) process.env.OBSERVE_APP_KEY = observe.appKey;
  if (observe?.appSecret !== undefined) process.env.OBSERVE_APP_SECRET = observe.appSecret;
}

/** A fresh module instance per case: AppModule is cached by import specifier. */
function loadAppModule(caseId: string) {
  return import(`./app.module?case=${caseId}`);
}

async function resolvedOptions(caseId: string): Promise<ObserveOptions> {
  const { AppModule } = await loadAppModule(caseId);
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  return moduleRef.get<ObserveOptions>(OBSERVE_OPTIONS, { strict: false });
}

describe('Observe configuration', () => {
  test('absent keys leave the agent unconfigured, with no fake credentials', async () => {
    setEnv();
    const options = await resolvedOptions('absent');

    expect(options.appKey).toBeUndefined();
    expect(options.appSecret).toBeUndefined();
    expect(options.enabled).toBe(false);
    expect(options.serviceId).toBe('app-api');
  });

  test('a valid key pair configures the agent with the validated credentials', async () => {
    setEnv({ appKey: 'fake-app-key', appSecret: 'fake-app-secret' });
    const options = await resolvedOptions('valid-pair');

    expect(options.appKey).toBe('fake-app-key');
    expect(options.appSecret).toBe('fake-app-secret');
    expect(options.enabled).toBe(true);
  });

  test('the factory never falls back to placeholder credentials', async () => {
    setEnv();
    const { createObserveOptions } = await loadAppModule('factory');
    const config = (values: Record<string, string | undefined>) => ({
      get: <T>(key: string) => values[key] as T | undefined,
    });

    expect(createObserveOptions(config({}))).toMatchObject({
      appKey: undefined,
      appSecret: undefined,
      enabled: false,
    });
    expect(createObserveOptions(config({ OBSERVE_APP_KEY: 'fake-app-key' }))).toMatchObject({
      enabled: false,
    });
    expect(
      createObserveOptions(
        config({
          OBSERVE_APP_KEY: 'fake-app-key',
          OBSERVE_APP_SECRET: 'fake-app-secret',
        }),
      ),
    ).toMatchObject({
      appKey: 'fake-app-key',
      appSecret: 'fake-app-secret',
      enabled: true,
    });
  });
});
