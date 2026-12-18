import { describe, expect, test } from 'bun:test';

import { UnsupportedDomainError, matchesDomain, parseActionReference } from './web.mappers';

describe('parseActionReference', () => {
  test('splits an Odoo reference into model and id', () => {
    expect(parseActionReference('ir.actions.client,1')).toEqual({
      model: 'ir.actions.client',
      id: 1n,
    });
  });

  test('rejects empty and malformed references', () => {
    expect(parseActionReference(null)).toBeNull();
    expect(parseActionReference('')).toBeNull();
    expect(parseActionReference('ir.actions.client')).toBeNull();
    expect(parseActionReference('ir.actions.client,')).toBeNull();
    expect(parseActionReference('ir.actions.client,x')).toBeNull();
  });
});

describe('matchesDomain', () => {
  const record = { id: 2, name: 'My Company', active: true, currency_id: [9, 'USD'] };

  test('an empty domain matches everything', () => {
    expect(matchesDomain(record, [])).toBe(true);
    expect(matchesDomain(record, undefined)).toBe(true);
  });

  test('consecutive terms are an implicit AND', () => {
    expect(
      matchesDomain(record, [
        ['name', 'ilike', 'company'],
        ['active', '=', true],
      ]),
    ).toBe(true);
    expect(
      matchesDomain(record, [
        ['name', 'ilike', 'company'],
        ['active', '=', false],
      ]),
    ).toBe(false);
  });

  test('supports |, !, in and many2one comparison', () => {
    expect(matchesDomain(record, ['|', ['id', '=', 1], ['id', '=', 2]])).toBe(true);
    expect(matchesDomain(record, ['!', ['id', '=', 2]])).toBe(false);
    expect(matchesDomain(record, [['id', 'in', [1, 2, 3]]])).toBe(true);
    expect(matchesDomain(record, [['currency_id', '=', 9]])).toBe(true);
  });

  test('an unsupported operator fails loudly', () => {
    expect(() => matchesDomain(record, [['id', 'child_of', 1]])).toThrow(UnsupportedDomainError);
  });
});
