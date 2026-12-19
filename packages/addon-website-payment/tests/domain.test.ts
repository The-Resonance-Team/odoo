import { describe, expect, test } from 'bun:test';

import { andDomains } from '../index';

// Odoo 20 source: odoo/orm/domains.py:255-304 and 615-639 (Domain.AND).

describe('andDomains (odoo/orm/domains.py:302-304, 615-639)', () => {
  test('the empty conjunction is the TRUE domain', () => {
    expect(andDomains([])).toEqual([]);
    expect(andDomains([[]])).toEqual([]);
    expect(andDomains([[], []])).toEqual([]);
  });

  test('one domain is returned as is', () => {
    expect(andDomains([[['a', '=', 1]]])).toEqual([['a', '=', 1]]);
  });

  test('two leaves are joined with &', () => {
    expect(andDomains([[['a', '=', 1]], [['b', '=', 2]]])).toEqual([
      '&',
      ['a', '=', 1],
      ['b', '=', 2],
    ]);
  });

  test('nested ANDs are flattened', () => {
    expect(
      andDomains([
        ['&', ['a', '=', 1], ['b', '=', 2]],
        ['|', ['c', '=', 3], ['d', '=', 4]],
      ]),
    ).toEqual(['&', '&', ['a', '=', 1], ['b', '=', 2], '|', ['c', '=', 3], ['d', '=', 4]]);
  });

  test('an implicit AND in a domain list is made explicit', () => {
    expect(
      andDomains([
        [
          ['a', '=', 1],
          ['b', '=', 2],
        ],
      ]),
    ).toEqual(['&', ['a', '=', 1], ['b', '=', 2]]);
  });

  test('the operand order is kept', () => {
    expect(
      andDomains([
        ['|', ['c', '=', 3], ['d', '=', 4]],
        ['&', ['a', '=', 1], ['b', '=', 2]],
      ]),
    ).toEqual(['&', '&', '|', ['c', '=', 3], ['d', '=', 4], ['a', '=', 1], ['b', '=', 2]]);
  });

  test('negation is kept as an operand', () => {
    expect(andDomains([['!', ['a', '=', 1]], [['b', '=', 2]]])).toEqual([
      '&',
      '!',
      ['a', '=', 1],
      ['b', '=', 2],
    ]);
  });

  test('TRUE domains disappear from the conjunction', () => {
    expect(andDomains([[], [['a', '=', 1]]])).toEqual([['a', '=', 1]]);
  });

  test('a malformed domain raises', () => {
    expect(() => andDomains([['&', ['a', '=', 1]]])).toThrow('Malformed domain');
  });
});
