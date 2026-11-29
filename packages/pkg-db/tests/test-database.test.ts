import { expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';

const nonce = '11111111-2222-3333-4444-555555555555';
const proof = `${nonce}:55493`;
const url = `postgresql://odoo_test:${nonce}@127.0.0.1:55493/odoo_test`;

test.each([url, `postgres://odoo_test:${nonce}@127.0.0.1:55493/odoo_test`])(
  'accepts a runner-issued isolated fixture URL %#',
  (value) => {
    expect(testDatabaseUrl(value, proof)).toBe(value);
  },
);

test.each([
  undefined,
  'not a url',
  `postgresql://odoo_test:22222222-2222-3333-4444-555555555555@127.0.0.1:55493/odoo_test`,
  `postgresql://odoo_test:${nonce}@127.0.0.1:55494/odoo_test`,
  `postgresql://odoo_test:${nonce}@localhost:55493/odoo_test`,
  `postgresql://odoo_test:${nonce}@remote.example/odoo_test`,
  `postgresql://odoo_test:${nonce}@127.0.0.1/odoo_test`,
  `postgresql://odoo_test:${nonce}@127.0.0.1:55493/odoo_test_fresh`,
  `postgresql://odoo_test:${nonce}@127.0.0.1:55493/odoo_test?host=remote.example`,
  `postgresql://odoo_test:${nonce}@127.0.0.1:55493/odoo_test#fragment`,
  `postgresql://other:${nonce}@127.0.0.1:55493/odoo_test`,
  `http://odoo_test:${nonce}@127.0.0.1:55493/odoo_test`,
])('rejects an unauthorized schema test database URL %#', (value) => {
  expect(() => testDatabaseUrl(value, proof)).toThrow();
});

test('rejects a URL when the runner proof is absent or malformed', () => {
  expect(() => testDatabaseUrl(url)).toThrow();
  expect(() => testDatabaseUrl(url, 'not-a-proof')).toThrow();
  expect(() => testDatabaseUrl(undefined, proof)).toThrow();
});
