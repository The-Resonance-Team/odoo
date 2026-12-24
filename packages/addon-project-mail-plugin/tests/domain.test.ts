import { describe, expect, test } from 'bun:test';

import { andDomains, orDomains } from '../index';

// Odoo 20 source: odoo-old/odoo/orm/domains.py (Domain.OR, Domain.AND).
// The project_mail_plugin controller builds its domains with these two.

describe('orDomains (Domain.OR)', () => {
  test('no item is the FALSE domain', () => {
    expect(orDomains([])).toEqual([[0, '=', 1]]);
  });

  test('one item is itself', () => {
    expect(orDomains([[['name', 'ilike', 'a']]])).toEqual([['name', 'ilike', 'a']]);
  });

  test('three items are a prefix OR chain', () => {
    expect(
      orDomains([[['name', 'ilike', 'a']], [['name', 'ilike', 'b']], [['name', 'ilike', 'c']]]),
    ).toEqual(['|', '|', ['name', 'ilike', 'a'], ['name', 'ilike', 'b'], ['name', 'ilike', 'c']]);
  });

  test('a TRUE item makes the OR TRUE', () => {
    expect(orDomains([[], [['name', 'ilike', 'a']]])).toEqual([]);
  });
});

describe('andDomains (Domain.AND)', () => {
  test('no item is the TRUE domain', () => {
    expect(andDomains([])).toEqual([]);
  });

  test('TRUE items are dropped', () => {
    expect(andDomains([[], [['is_template', '=', false]]])).toEqual([['is_template', '=', false]]);
  });

  test('a FALSE item makes the AND FALSE', () => {
    expect(andDomains([[['is_template', '=', false]], [[0, '=', 1]]])).toEqual([[0, '=', 1]]);
  });

  test('three items are a prefix AND chain', () => {
    expect(andDomains([[['a', '=', 1]], [['b', '=', 2]], [['c', '=', 3]]])).toEqual([
      '&',
      '&',
      ['a', '=', 1],
      ['b', '=', 2],
      ['c', '=', 3],
    ]);
  });
});
