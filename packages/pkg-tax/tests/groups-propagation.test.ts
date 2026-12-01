// Unit tests for groups, include_base_amount, is_base_affected and the repartition step. Expected
// numbers are copied from cases captured from Odoo 20 (tests/vectors/*.json, case names in each
// title) or from the Odoo docstrings; none is computed by hand. The vector files cover the other
// shapes (duplicates, empty groups, the propagation scenarios under each special mode).
import { describe, expect, test } from 'bun:test';

import { computeAll, type GroupTaxInput, type TaxInput } from '@odoo/pkg-tax';

const percent = (
  id: number,
  amount: number,
  sequence: number,
  extra: Partial<TaxInput> = {},
): TaxInput => ({
  id,
  sequence,
  amount,
  amountType: 'percent',
  includeBaseAmount: false,
  ...extra,
});
const taxGroup = (id: number, sequence: number, children: TaxInput[]): GroupTaxInput => ({
  id,
  sequence,
  amountType: 'group',
  children,
});
const INC = { priceIncludeOverride: 'tax_included' } as const;
const EXC = { priceIncludeOverride: 'tax_excluded' } as const;
const at100 = { priceUnit: 100, quantity: 1, roundingMethod: 'round_per_line' as const };
// [taxId, base, amount, groupTaxId] in result order. No expected value is a zero, so toEqual is exact.
type Row = [number, number, number, number | null];
const rows = (input: Parameters<typeof computeAll>[0]): Row[] =>
  computeAll(input).taxesData.map((d) => [d.taxId, d.baseAmount, d.taxAmount, d.groupTaxId]);

describe('groups: flatten and sort like _flatten_taxes_and_sort_them', () => {
  test("Odoo's docstring: [G, B([A, D, F]), E, C] computes as [A, D, F, C, E, G]", () => {
    const [a, c, d, e, f, g] = [1, 3, 4, 5, 6, 7].map((id) => percent(id, id, id));
    const b = taxGroup(2, 2, [a!, d!, f!]);
    const result = computeAll({ ...at100, taxes: [g!, b, e!, c!] });
    expect(result.taxesData.map((x) => x.taxId)).toEqual([1, 4, 6, 3, 5, 7]);
    expect(result.taxesData.map((x) => x.groupTaxId)).toEqual([2, 2, 2, null, null, null]);
  });
  test('groups-006 and groups-010: a tax id is computed once; a child in two groups reports the last', () => {
    const taxes = [percent(2, 6, 2), taxGroup(3, 9, [percent(1, 5, 1)]), percent(1, 5, 1)];
    expect(rows({ ...at100, taxes })).toEqual([
      [1, 100, 5, 3],
      [2, 100, 6, null],
    ]);
    const [t1, t2, t3] = [percent(1, 5, 1), percent(2, 6, 1), percent(3, 7, 1)];
    expect(rows({ ...at100, taxes: [taxGroup(4, 2, [t1, t2]), taxGroup(5, 3, [t2, t3])] })).toEqual(
      [
        [1, 100, 5, 4],
        [2, 100, 6, 5],
        [3, 100, 7, 5],
      ],
    );
  });
});

describe('include_base_amount and is_base_affected', () => {
  test('base-propagation-037 and -043: 10% include_base_amount then 10%, affected or not', () => {
    const first = percent(1, 10, 1, { ...EXC, includeBaseAmount: true });
    expect(rows({ ...at100, taxes: [percent(2, 10, 2, EXC), first] })).toEqual([
      [1, 100, 10, null],
      [2, 110, 11, null],
    ]);
    const notAffected = percent(2, 10, 2, { ...EXC, isBaseAffected: false });
    expect(rows({ ...at100, taxes: [first, notAffected] })).toEqual([
      [1, 100, 10, null],
      [2, 100, 10, null],
    ]);
  });
  test('base-propagation-063: included include_base_amount taxes keep the unrounded base', () => {
    const taxes = [
      percent(1, 10, 1, { ...INC, includeBaseAmount: true }),
      percent(2, 20, 2, { ...INC, includeBaseAmount: true, isBaseAffected: false }),
    ];
    const result = computeAll({
      roundingMethod: 'round_per_line',
      priceUnit: 132,
      quantity: 1,
      taxes,
    });
    expect(result.totalExcluded).toBe(101.54);
    expect(result.taxesData.map((d) => d.baseAmount)).toEqual([
      101.53999999999999, 101.53999999999999,
    ]);
  });
});

describe('repartition: the one 100% line rounds again and adds back the delta', () => {
  test('groups-065 (KWD): float_round is not idempotent near 7e11', () => {
    const taxes = [
      { ...percent(2, 32.99, 1), amountType: 'fixed' as const },
      percent(3, 5.38, 2),
      taxGroup(4, 10, [
        percent(1, 100, 3, { ...INC, includeBaseAmount: true, isBaseAffected: false }),
      ]),
    ];
    const result = computeAll({
      roundingMethod: 'round_per_line',
      priceUnit: 69190374734.65,
      quantity: 20,
      taxes,
      precisionRounding: 0.001,
      specialMode: 'total_included',
      documentTaxMode: 'tax_included',
    });
    expect(result.totalIncluded).toBe(1383807494693.002);
    expect(result.taxesData.map((d) => d.taxAmount)).toEqual([
      659.8, 35323990880.141, 691903747016.6011,
    ]);
  });
});
