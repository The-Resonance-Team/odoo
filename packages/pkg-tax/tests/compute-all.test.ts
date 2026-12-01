// Unit tests for the computation graph. Expected numbers are copied from cases captured from
// Odoo 20 (tests/vectors/*.json, case names in each title) or from the Odoo docstrings; none is
// computed by hand.
import { describe, expect, test } from 'bun:test';

import {
  computeAll as computeAllWith,
  isPriceIncluded,
  type ComputeAllInput,
  type GroupTaxInput,
  type TaxInput,
} from '@odoo/pkg-tax';

// The rounding method is required (#70). These tests exercise `round_per_line` unless they say otherwise.
const computeAll = (input: Omit<ComputeAllInput, 'roundingMethod'>) =>
  computeAllWith({ roundingMethod: 'round_per_line', ...input });

const tax = (
  id: number,
  amountType: TaxInput['amountType'],
  amount: number,
  extra: Partial<TaxInput> = {},
): TaxInput => ({ id, sequence: 1, amount, amountType, includeBaseAmount: false, ...extra });

const INC = { priceIncludeOverride: 'tax_included' } as const;
const EXC = { priceIncludeOverride: 'tax_excluded' } as const;

describe('isPriceIncluded', () => {
  const t = (extra: Partial<TaxInput> = {}): TaxInput => tax(1, 'percent', 10, extra);

  test('a negative factor wins over a special mode and the override', () => {
    expect(
      isPriceIncluded(t({ hasNegativeFactor: true, ...INC }), 'tax_included', 'total_included'),
    ).toBe(false);
  });
  test('a special mode wins over the override', () => {
    expect(isPriceIncluded(t(EXC), null, 'total_included')).toBe(true);
    expect(isPriceIncluded(t(INC), null, 'total_excluded')).toBe(false);
  });
  test('the override wins over the document mode', () => {
    expect(isPriceIncluded(t(INC), 'tax_excluded')).toBe(true);
    expect(isPriceIncluded(t(EXC), 'tax_included')).toBe(false);
  });
  test('the document mode wins over the company setting', () => {
    expect(isPriceIncluded(t({ companyPriceInclude: 'tax_included' }), 'tax_excluded')).toBe(false);
    expect(isPriceIncluded(t({ companyPriceInclude: 'tax_excluded' }), 'tax_included')).toBe(true);
  });
  test('without override the company setting decides, tax_excluded by default', () => {
    expect(isPriceIncluded(t({ companyPriceInclude: 'tax_included' }))).toBe(true);
    expect(isPriceIncluded(t())).toBe(false);
  });
  test('an override of tax_excluded beats a company setting of tax_included', () => {
    expect(isPriceIncluded(t({ companyPriceInclude: 'tax_included', ...EXC }))).toBe(false);
  });
});

describe('special modes (Odoo docstring of _get_tax_details; price-included-020 and -021)', () => {
  test('total_excluded: 100 with a 21% price-included tax gives the same as 121 without a mode', () => {
    const r = computeAll({
      priceUnit: 100,
      quantity: 1,
      taxes: [tax(1, 'percent', 21, INC)],
      specialMode: 'total_excluded',
    });
    expect([r.totalExcluded, r.totalIncluded]).toEqual([100, 121]);
    expect(r.taxesData.map((d) => [d.baseAmount, d.taxAmount, d.priceInclude])).toEqual([
      [100, 21, true],
    ]);
  });
  test('total_included: 121 with a 21% price-excluded tax gives the same as 100 without a mode', () => {
    const r = computeAll({
      priceUnit: 121,
      quantity: 1,
      taxes: [tax(1, 'percent', 21, EXC)],
      specialMode: 'total_included',
    });
    expect([r.totalExcluded, r.totalIncluded]).toEqual([100, 121]);
    expect(r.taxesData.map((d) => [d.baseAmount, d.taxAmount, d.priceInclude])).toEqual([
      [100, 21, false],
    ]);
  });
});

describe('batching and ordering', () => {
  test('equal sequences are ordered by id, whatever the input order (price-included-002)', () => {
    const r = computeAll({
      priceUnit: 0.1 + 0.2,
      quantity: 1,
      taxes: [tax(2, 'percent', 20.2, INC), tax(1, 'percent', 10.1, INC)],
    });
    expect(r.taxesData.map((d) => d.taxId)).toEqual([1, 2]);
    expect(r.taxesData.map((d) => [d.baseAmount, d.taxAmount])).toEqual([
      [0.22999999999999998, 0.02],
      [0.22999999999999998, 0.05],
    ]);
    expect([r.totalExcluded, r.totalIncluded]).toEqual([0.23, 0.3]);
  });

  test('three price-included percents are one batch, summed as 0.6 (price-included-003)', () => {
    const r = computeAll({
      priceUnit: 100,
      quantity: 3,
      taxes: [
        tax(2, 'percent', 0.2, INC),
        tax(3, 'percent', 0.3, INC),
        tax(1, 'percent', 0.1, INC),
      ],
    });
    expect(r.taxesData.map((d) => [d.taxId, d.baseAmount, d.taxAmount])).toEqual([
      [1, 298.21, 0.3],
      [2, 298.21, 0.6],
      [3, 298.21, 0.89],
    ]);
    expect([r.totalExcluded, r.totalIncluded]).toEqual([298.21, 300]);
  });

  test('a division batch summing to 100% (price-included-011 and -010)', () => {
    const divisions = (extra: Partial<TaxInput>): TaxInput[] => [
      tax(2, 'division', 33.33, extra),
      tax(1, 'division', 33.33, extra),
      tax(3, 'division', 33.34, extra),
    ];
    const included = computeAll({ priceUnit: 100, quantity: 1, taxes: divisions(INC) });
    expect([included.totalExcluded, included.totalIncluded]).toEqual([0, 100]);
    expect(included.taxesData.map((d) => [d.baseAmount, d.taxAmount])).toEqual([
      [0, 33.33],
      [0, 33.33],
      [0, 33.34],
    ]);
    const excluded = computeAll({ priceUnit: 100, quantity: 1, taxes: divisions(EXC) });
    expect([excluded.totalExcluded, excluded.totalIncluded]).toEqual([100, 200]);
  });

  test('price-included then price-excluded with total_excluded (price-included-022)', () => {
    const r = computeAll({
      priceUnit: 110,
      quantity: 1,
      taxes: [tax(1, 'percent', 10, INC), tax(2, 'percent', 10, { sequence: 2, ...EXC })],
      specialMode: 'total_excluded',
    });
    expect(r.taxesData.map((d) => [d.baseAmount, d.taxAmount, d.priceInclude])).toEqual([
      [110, 11, true],
      [110, 11, false],
    ]);
    expect([r.totalExcluded, r.totalIncluded]).toEqual([110, 132]);
  });

  test('a price-excluded fixed tax with total_included (price-included-023)', () => {
    const r = computeAll({
      priceUnit: 122,
      quantity: 1,
      taxes: [tax(1, 'fixed', 1, EXC), tax(2, 'percent', 10, { sequence: 2, ...EXC })],
      specialMode: 'total_included',
    });
    expect(r.taxesData.map((d) => [d.baseAmount, d.taxAmount])).toEqual([
      [110, 1],
      [110, 11],
    ]);
    expect([r.totalExcluded, r.totalIncluded]).toEqual([110, 122]);
  });

  test('document mode and company setting (price-included-024 and -026)', () => {
    const doc = computeAll({
      priceUnit: 127,
      quantity: 1,
      taxes: [tax(1, 'percent', 21), tax(2, 'percent', 6, { sequence: 2 })],
      documentTaxMode: 'tax_included',
    });
    expect([doc.totalExcluded, doc.totalIncluded]).toEqual([100, 127]);
    const company = computeAll({
      priceUnit: 100,
      quantity: 1,
      taxes: [
        tax(2, 'fixed', 2, { sequence: 2, companyPriceInclude: 'tax_included' }),
        tax(1, 'percent', 21, { companyPriceInclude: 'tax_included' }),
      ],
    });
    expect(company.taxesData.map((d) => [d.baseAmount, d.taxAmount, d.priceInclude])).toEqual([
      [80.99, 17.01, true],
      [80.99, 2, true],
    ]);
  });
});

describe('floating point through the new paths (Object.is)', () => {
  test('1.005 and 2.675 with a price-included 10% tax (price-included-000 and -001)', () => {
    const a = computeAll({ priceUnit: 1.005, quantity: 1, taxes: [tax(1, 'percent', 10, INC)] });
    expect([
      a.totalExcluded,
      a.totalIncluded,
      a.taxesData[0]!.baseAmount,
      a.taxesData[0]!.taxAmount,
    ]).toEqual([0.92, 1.01, 0.92, 0.09]);
    const b = computeAll({ priceUnit: 2.675, quantity: 1, taxes: [tax(1, 'percent', 10, INC)] });
    expect([
      b.totalExcluded,
      b.totalIncluded,
      b.taxesData[0]!.baseAmount,
      b.taxesData[0]!.taxAmount,
    ]).toEqual([2.44, 2.68, 2.4400000000000004, 0.24]);
  });

  test('-0 price with a fixed and a price-included tax gives +0 amounts (price-included-004)', () => {
    const r = computeAll({
      priceUnit: -0,
      quantity: 1,
      taxes: [tax(1, 'fixed', 1), tax(2, 'percent', 21, { sequence: 2, ...INC })],
    });
    expect(r.taxesData.map((d) => [d.baseAmount, d.taxAmount])).toEqual([
      [0, 1],
      [0, 0],
    ]);
    expect(Object.is(r.taxesData[1]!.taxAmount, 0)).toBe(true);
    expect(Object.is(r.totalExcluded, 0)).toBe(true);
    expect(r.totalIncluded).toBe(1);
  });

  test('a batch of -50% and -50% has factor 0 and no division by zero (price-included-012)', () => {
    const r = computeAll({
      priceUnit: 100,
      quantity: 1,
      taxes: [tax(2, 'percent', -50, INC), tax(1, 'percent', -50, INC)],
    });
    expect(r.taxesData.map((d) => [d.baseAmount, d.taxAmount])).toEqual([
      [100, 0],
      [100, 0],
    ]);
    expect(Object.is(r.taxesData[0]!.taxAmount, 0)).toBe(true);
  });

  test('1e11 with a price-included 21% tax (price-included-014)', () => {
    const r = computeAll({
      priceUnit: 100000000000.37,
      quantity: 3,
      taxes: [tax(1, 'percent', 21, INC)],
    });
    expect([r.totalExcluded, r.totalIncluded, r.taxesData[0]!.taxAmount]).toEqual([
      247933884298.44, 300000000001.11, 52066115702.67,
    ]);
  });

  test('a negative price with a fixed tax takes the negative sign (price-included-016)', () => {
    const r = computeAll({
      priceUnit: -123.45,
      quantity: 2,
      taxes: [tax(2, 'percent', 7, { sequence: 2, ...INC }), tax(1, 'fixed', 3, INC)],
    });
    expect(r.taxesData.map((d) => [d.baseAmount, d.taxAmount])).toEqual([
      [-225.14000000000001, -6],
      [-225.14000000000001, -15.76],
    ]);
    expect([r.totalExcluded, r.totalIncluded]).toEqual([-225.14, -246.9]);
  });

  test('a negative quantity with a fixed tax (price-included-017)', () => {
    const r = computeAll({
      priceUnit: 50,
      quantity: -3,
      taxes: [tax(2, 'percent', 10, { sequence: 2 }), tax(1, 'fixed', 3)],
    });
    expect(r.taxesData.map((d) => [d.baseAmount, d.taxAmount])).toEqual([
      [-150, -9],
      [-150, -15],
    ]);
  });
});

describe('unsupported scope throws clear errors', () => {
  const base = { priceUnit: 100, quantity: 1 };
  test('a reverse-charge tax (#70)', () => {
    expect(() =>
      computeAll({ ...base, taxes: [tax(1, 'percent', 10, { hasNegativeFactor: true })] }),
    ).toThrow(/reverse-charge.*#70/);
  });
  test('a group inside a group', () => {
    const inner = { id: 2, sequence: 1, amountType: 'group', children: [] };
    const outer = { id: 1, sequence: 1, amountType: 'group', children: [inner] };
    expect(() => computeAll({ ...base, taxes: [outer as unknown as GroupTaxInput] })).toThrow(
      /Nested group/,
    );
  });
  test('an unknown amount type', () => {
    const code = { ...tax(1, 'percent', 10), amountType: 'code' };
    expect(() => computeAll({ ...base, taxes: [code as unknown as TaxInput] })).toThrow(/code/);
  });
});
