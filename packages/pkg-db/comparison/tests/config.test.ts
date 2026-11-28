import { describe, expect, test } from 'bun:test';
import {
  ComparisonConfigError,
  describeTarget,
  parseTargets,
  redactSecrets,
  targetsFromEnv,
} from '../../src/comparison';

const reference =
  'postgresql://ref_user:ref-secret-DO-NOT-PRINT@127.0.0.1:55491/odoo_reference_fixture';
const rewrite = 'postgresql://rw_user:rw-secret-DO-NOT-PRINT@127.0.0.1:55492/rewrite_fixture';

describe('explicit target guards', () => {
  test('keeps the two roles separate and describes endpoints without credentials', () => {
    const pair = parseTargets({ reference, rewrite });
    expect(pair.reference.database).toBe('odoo_reference_fixture');
    expect(pair.rewrite.database).toBe('rewrite_fixture');
    const described = JSON.stringify([
      describeTarget(pair.reference),
      describeTarget(pair.rewrite),
    ]);
    expect(described).toContain('odoo_reference_fixture');
    expect(described).not.toContain('ref-secret-DO-NOT-PRINT');
    expect(described).not.toContain('rw-secret-DO-NOT-PRINT');
    expect(described).not.toContain('ref_user');
  });

  test.each([
    { reference: undefined, rewrite },
    { reference, rewrite: undefined },
    { reference: '', rewrite },
  ])('fails closed on a missing target %#', (input) => {
    expect(() => parseTargets(input)).toThrow(ComparisonConfigError);
  });

  test('rejects a single database used for both roles', () => {
    expect(() => parseTargets({ reference, rewrite: reference })).toThrow(/same database/);
  });

  test('rejects DNS hostnames, including localhost aliases', () => {
    const alias = 'postgres://ref_user:secret@localhost:55491/odoo_reference_fixture';
    expect(() => parseTargets({ reference, rewrite: alias })).toThrow(/numeric loopback/);
  });

  test('rejects non-loopback endpoints and the allowRemote flag', () => {
    const remote = 'postgresql://u:p@db.example.internal:55491/ref_fixture';
    expect(() => parseTargets({ reference: remote, rewrite })).toThrow(/numeric loopback/);
    expect(() => parseTargets({ reference, rewrite }, { allowRemote: true })).toThrow(
      /not supported/,
    );
  });

  test('normalizes numeric loopback aliases for the same-database guard', () => {
    const local = 'postgresql://u:p@[::1]:55492/rewrite_fixture';
    const alias = 'postgresql://u:p@127.0.0.1:55492/rewrite_fixture';
    expect(() => parseTargets({ reference: local, rewrite: alias })).toThrow(/same database/);
  });

  test.each([5432, 55432, 55439])('rejects reserved local port %#', (port) => {
    const reserved = `postgresql://u:p@127.0.0.1:${port}/some_fixture`;
    expect(() => parseTargets({ reference: reserved, rewrite })).toThrow(/reserved/);
  });

  test.each([
    'http://127.0.0.1:55491/ref_fixture',
    'postgresql://u:p@127.0.0.1:55491/ref_fixture?host=remote',
    'postgresql://u:p@127.0.0.1:55491/ref_fixture#fragment',
    'postgresql://u:p@127.0.0.1:55491/',
    'postgresql://127.0.0.1:55491/ref_fixture',
  ])('rejects ambiguous URL shape %#', (url) => {
    expect(() => parseTargets({ reference: url, rewrite })).toThrow(ComparisonConfigError);
  });

  test('reads only the two explicit environment variables', () => {
    expect(() =>
      targetsFromEnv({
        ODOO_REFERENCE_DATABASE_URL: reference,
        REWRITE_DATABASE_URL: rewrite,
        PGHOST: 'db.example.internal',
        PGDATABASE: 'odoo_reference_fixture',
      }),
    ).not.toThrow();
  });

  test('redacts known credential values from diagnostics', () => {
    expect(redactSecrets('password=ref-secret-DO-NOT-PRINT', ['ref-secret-DO-NOT-PRINT'])).toBe(
      'password=<REDACTED>',
    );
  });
});
