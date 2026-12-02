import { describe, expect, test } from 'bun:test';

import { checkQty, computePrice, computeQuantity } from '../index';
import type { UnitOfMeasure } from '../index';

import { ormCases, runOrmCase } from './oracle-adapter';
import type { OrmCase } from './oracle-adapter';

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };
const dozen: UnitOfMeasure = { id: 2n, factor: 12, relativeFactor: 12 };
const pack6: UnitOfMeasure = { id: 3n, factor: 6, relativeFactor: 6 };
const zero: UnitOfMeasure = { id: 0n, factor: 0, relativeFactor: 1 };

describe('configured Product Unit precision', () => {
  test('omitted precision fails closed on a real rounding path', () => {
    expect(() => computeQuantity(unit, 1, dozen)).toThrow('Product Unit precision is required');
    expect(() => checkQty(13, pack6, unit)).toThrow('Product Unit precision is required');
  });

  test('early zero and empty paths never consult precision', () => {
    expect(computeQuantity(unit, 0, dozen)).toBe(0);
    expect(computeQuantity(null, 5, dozen)).toBe(5);
    expect(computeQuantity(dozen, 2, null)).toBe(24);
  });

  test('configured digits 2 and 4 give different observable results', () => {
    expect(computeQuantity(unit, 1, dozen, { digits: 2 })).toBe(0.09);
    expect(computeQuantity(unit, 1, dozen, { digits: 4 })).toBe(0.0834);
  });
});

describe('packaging direction', () => {
  test('self is the packaging unit and the target is the product unit', () => {
    expect(checkQty(13, pack6, unit, 2)).toBe(12);
    expect(checkQty(13, unit, pack6, 2)).toBe(12.920000000000002);
  });
});

describe('canonical bigint identity and resolved factors', () => {
  test('numeric alias is not the same identity as bigint 1', () => {
    const alias = { id: 1 as unknown as bigint, factor: 12 };
    // Same-unit would return 2; a real conversion returns 2/12 rounded UP.
    expect(computeQuantity(unit, 2, alias, { digits: 2 })).toBe(0.17);
  });

  test('missing or non-finite factor fails closed', () => {
    const missing = { id: 9n, factor: undefined as unknown as number };
    expect(() => computeQuantity(missing, 2, unit, { digits: 2 })).toThrow('factor is missing');
    const notFinite = { id: 10n, factor: Number.POSITIVE_INFINITY };
    expect(() => computePrice(2, notFinite, unit)).toThrow('factor is missing');
  });
});

describe('zero denominators', () => {
  test('a zero denominator throws instead of returning Infinity', () => {
    expect(() => computeQuantity(unit, 2, zero, { digits: 2 })).toThrow('float division by zero');
    expect(() => computePrice(2, zero, unit)).toThrow('float division by zero');
  });

  test('zero numerator and early returns keep source results', () => {
    expect(computeQuantity(zero, 2, unit, { digits: 2 })).toBe(0);
    expect(computeQuantity(unit, 0, zero, { digits: 2 })).toBe(0);
    expect(computePrice(2, unit, zero)).toBe(0);
  });
});

describe('real Odoo UomUom methods on synthetic records', () => {
  test.each(ormCases)('$id %#', (testCase: OrmCase) => {
    if (testCase.error !== undefined) {
      expect(() => runOrmCase(testCase)).toThrow(testCase.message as string);
    } else {
      expect(runOrmCase(testCase)).toBe(testCase.expected);
    }
  });
});
