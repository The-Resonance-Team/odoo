import { expect, test } from 'bun:test';
import { createCatalogSessionFactory } from '../../src/comparison';
import { pair } from './synthetic';

test('catalog factory revalidates a manually constructed remote target', async () => {
  const manual = {
    role: 'rewrite',
    host: 'db.example.internal',
    port: 55618,
    database: 'odoo_rw',
    user: 'u',
    password: 'p',
    hostKey: 'db.example.internal',
    baselineOptIn: false,
  };
  await expect(createCatalogSessionFactory()(manual as never)).rejects.toThrow(/numeric loopback/);
});

test('catalog factory revalidates baseline role and opt-in fields', async () => {
  const asReference = {
    role: 'odoo-reference',
    host: '127.0.0.1',
    port: 55432,
    database: 'odoo_rewrite_stable',
    user: 'u',
    password: 'p',
    hostKey: 'loopback',
    baselineOptIn: true,
  };
  const asRewrite = { ...asReference, role: 'rewrite' };
  await expect(createCatalogSessionFactory()(asReference as never)).rejects.toThrow(
    /rewrite baseline/,
  );
  await expect(createCatalogSessionFactory()(asRewrite as never)).rejects.toThrow(/opt-in/);
  await expect(
    createCatalogSessionFactory({ allowStableBaseline: true })(asReference as never),
  ).rejects.toThrow(/rewrite baseline/);
});

test('catalog factory rejects its own allowRemote option', async () => {
  await expect(createCatalogSessionFactory({ allowRemote: true })(pair.rewrite)).rejects.toThrow(
    /not supported/,
  );
});

test('catalog factory rejects a missing target with a configuration error', async () => {
  await expect(createCatalogSessionFactory()(undefined as never)).rejects.toThrow(
    /target settings are required/,
  );
});
