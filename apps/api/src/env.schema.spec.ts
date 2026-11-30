import { describe, expect, test } from 'bun:test';
import { envSchema } from './env.schema';

const validEnv = {
  WEB_ORIGIN: 'http://localhost:3001',
  DATABASE_URL: 'postgresql://odoo:odoo@localhost:5432/odoo',
  SHADOW_DATABASE_URL: 'postgresql://odoo:odoo@localhost:5432/odoo_shadow',
  S3_ENDPOINT: 'https://example.r2.cloudflarestorage.com',
  S3_BUCKET: 'odoo',
  AWS_ACCESS_KEY_ID: 'key',
  AWS_SECRET_ACCESS_KEY: 'secret',
  OBSERVE_APP_KEY: '',
  OBSERVE_APP_SECRET: '',
};

describe('envSchema', () => {
  test('applies defaults and treats blank optional keys as absent', () => {
    const env = envSchema.parse(validEnv);
    expect(env.PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.OBSERVE_APP_KEY).toBeUndefined();
    expect(env.OBSERVE_APP_SECRET).toBeUndefined();
  });

  test('fails closed when a required origin is missing', () => {
    const { WEB_ORIGIN: _unused, ...rest } = validEnv;
    expect(envSchema.safeParse(rest).success).toBe(false);
  });

  test('fails closed when R2 credentials are incomplete', () => {
    const { AWS_SECRET_ACCESS_KEY: _unused, ...rest } = validEnv;
    const result = envSchema.safeParse(rest);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((issue) => issue.path.includes('AWS_SECRET_ACCESS_KEY')),
      ).toBe(true);
    }
  });

  test('requires both observe keys when either is present', () => {
    for (const partial of [{ OBSERVE_APP_KEY: 'app-key' }, { OBSERVE_APP_SECRET: 'app-secret' }]) {
      expect(envSchema.safeParse({ ...validEnv, ...partial }).success).toBe(false);
    }
  });

  test('accepts a complete observe key pair', () => {
    const env = envSchema.parse({
      ...validEnv,
      OBSERVE_APP_KEY: 'app-key',
      OBSERVE_APP_SECRET: 'app-secret',
    });
    expect(env.OBSERVE_APP_KEY).toBe('app-key');
    expect(env.OBSERVE_APP_SECRET).toBe('app-secret');
  });

  test('refuses a plain http web origin in production', () => {
    const result = envSchema.safeParse({
      ...validEnv,
      NODE_ENV: 'production',
    });
    expect(result.success).toBe(false);
  });
});
