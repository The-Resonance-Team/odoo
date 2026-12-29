import { describe, expect, test } from 'bun:test';

import { domainCondition, isTrueDomain, orDomains } from '../index';

// Odoo 20 source: odoo-old/odoo/orm/domains.py (Domain.OR, Domain.AND).

describe('orDomains', () => {
  test('one item is itself', () => {
    const condition = domainCondition('name', 'ilike', 'acme');
    expect(orDomains([condition])).toEqual(condition);
  });

  test('several items are one OR group', () => {
    expect(
      orDomains([domainCondition('name', 'ilike', 'a'), domainCondition('name', 'ilike', 'b')]),
    ).toEqual({
      op: 'or',
      operands: [
        { op: 'condition', field: 'name', operator: 'ilike', value: 'a' },
        { op: 'condition', field: 'name', operator: 'ilike', value: 'b' },
      ],
    });
  });

  test('nested OR groups are flattened', () => {
    expect(
      orDomains([
        {
          op: 'or',
          operands: [domainCondition('name', 'ilike', 'a'), domainCondition('name', 'ilike', 'b')],
        },
        domainCondition('name', 'ilike', 'c'),
      ]),
    ).toEqual({
      op: 'or',
      operands: [
        { op: 'condition', field: 'name', operator: 'ilike', value: 'a' },
        { op: 'condition', field: 'name', operator: 'ilike', value: 'b' },
        { op: 'condition', field: 'name', operator: 'ilike', value: 'c' },
      ],
    });
  });

  test('no item is an OR with no operand, the FALSE domain', () => {
    expect(orDomains([])).toEqual({ op: 'or', operands: [] });
  });
});

describe('isTrueDomain', () => {
  test('the empty AND list is TRUE', () => {
    expect(isTrueDomain({ op: 'and', operands: [] })).toBe(true);
  });

  test('a condition or a non-empty group is not', () => {
    expect(isTrueDomain(domainCondition('name', 'ilike', 'a'))).toBe(false);
    expect(isTrueDomain({ op: 'and', operands: [domainCondition('name', 'ilike', 'a')] })).toBe(
      false,
    );
    expect(isTrueDomain({ op: 'or', operands: [] })).toBe(false);
  });
});
