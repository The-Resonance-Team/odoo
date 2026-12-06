import { describe, expect, test } from 'bun:test';

import {
  checkFactor,
  checkQty,
  computePrice,
  computeQuantity,
  deriveFactor,
  hasCommonReference,
  type UnitOfMeasure,
} from '../index';

import { ormCases, runOrmCase, type OrmCase } from './oracle-adapter';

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

describe('_compute_factor', () => {
  test('a root unit uses its relative factor directly', () => {
    expect(deriveFactor(1.005)).toBe(1.005);
  });

  test('a reference multiplies the relative factor', () => {
    expect(deriveFactor(100, 10)).toBe(1000);
  });

  test('a zero relative factor fails closed even though the source could multiply', () => {
    expect(() => deriveFactor(0)).toThrow('float division by zero');
  });

  test('a non-finite reference factor fails closed', () => {
    expect(() => deriveFactor(1, Number.NaN)).toThrow('factor is missing');
  });
});

describe('_check_factor', () => {
  test('a reference unit must have relative factor 1', () => {
    expect(() => checkFactor(1, false)).not.toThrow();
    expect(() => checkFactor(20, false)).toThrow('Reference unit of measure is missing.');
  });

  test('a unit with a reference may have any relative factor', () => {
    expect(() => checkFactor(20, true)).not.toThrow();
  });
});

describe('_has_common_reference', () => {
  test('siblings under one reference share it', () => {
    expect(hasCommonReference('1/2/3/', '1/2/4/')).toBe(true);
  });

  test('unrelated hierarchies do not', () => {
    expect(hasCommonReference('1/2/3/', '5/')).toBe(false);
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
