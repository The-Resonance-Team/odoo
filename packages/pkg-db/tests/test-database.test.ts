import { expect, test } from 'bun:test';
import { testDatabaseUrl } from './test-database';

test.each([
  'postgresql://odoo:odoo@127.0.0.1:5432/odoo_test_fresh',
  'postgres://odoo:odoo@localhost/odoo_test',
])('accepts an explicit local test database %#', (url) => {
  expect(testDatabaseUrl(url)).toBe(url);
});

test.each([
  undefined,
  'not a url',
  'postgresql://odoo:odoo@remote.example/odoo_test',
  'postgresql://odoo:odoo@localhost/odoo',
  'postgresql://odoo:odoo@localhost/odoo_test?host=remote.example',
  'postgresql://odoo:odoo@localhost/odoo_test#fragment',
  'http://localhost/odoo_test',
])('rejects unsafe test database URL %#', (url) => {
  expect(() => testDatabaseUrl(url)).toThrow();
});
