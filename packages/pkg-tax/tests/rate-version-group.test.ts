// ADR 0011 date-versioned tax rates: intentional new behavior in this rewrite,
// not Odoo parity (Odoo has a single rate per tax). Expected values here come
// from the ADR 0011 rules confirmed for Wave 0, not from Odoo.
import { describe, expect, test } from 'bun:test';

import {
  TaxRateVersionError,
  selectGroupTaxForDate,
  selectTaxForDate,
  selectTaxRateVersion,
  type GroupTaxRateVersionInput,
  type LeafTaxRateVersionInput,
  type TaxRateVersionInput,
} from '@odoo/pkg-tax/rate-version';
import { computeAll, type GroupTaxInput, type TaxInput } from '@odoo/pkg-tax';

const percent = (
  amount: number,
  effectiveFrom: string | null,
  effectiveTo: string | null,
): LeafTaxRateVersionInput => ({ amount, amountType: 'percent', effectiveFrom, effectiveTo });

const groupVersion = (
  amount: number,
  effectiveFrom: string | null,
  effectiveTo: string | null,
): GroupTaxRateVersionInput => ({
  amount,
  amountType: 'group',
  effectiveFrom,
  effectiveTo,
});

describe('selectGroupTaxForDate', () => {
  const leaf = (
    amount: number,
    amountType: LeafTaxRateVersionInput['amountType'],
    effectiveFrom: string | null,
    effectiveTo: string | null,
  ) => ({ amount, amountType, effectiveFrom, effectiveTo });
  const child = (id: number, extra: Partial<TaxInput> = {}): TaxInput => ({
    id,
    sequence: id,
    amount: 10,
    amountType: 'percent',
    includeBaseAmount: false,
    ...extra,
  });
  const groupVersions = [
    groupVersion(0, null, '2026-06-30'),
    groupVersion(999, '2026-07-01', null),
  ];
  const childBVersions = [percent(5, null, '2026-06-30'), leaf(2.5, 'fixed', '2026-07-01', null)];
  const childVersions = () =>
    new Map<number, readonly LeafTaxRateVersionInput[]>([
      [1, [percent(10, null, '2026-06-30'), percent(8, '2026-07-01', null)]],
      [2, childBVersions],
    ]);
  const group = (children: TaxInput[]): GroupTaxInput => ({
    id: 9,
    sequence: 4,
    amountType: 'group',
    children,
  });

  test('materializes the group and each child by date, preserving identity, order and shared fields', () => {
    const a = child(1, { includeBaseAmount: true, formula: 'base * 0.5' });
    const b = child(2);
    const supplied = group([b, a]);
    const before = selectGroupTaxForDate(supplied, groupVersions, childVersions(), '2026-06-30');
    expect([before.id, before.sequence, before.amountType]).toEqual([9, 4, 'group']);
    expect('amount' in before).toBe(false);
    expect(before.children.map((x) => [x.id, x.amount, x.amountType])).toEqual([
      [2, 5, 'percent'],
      [1, 10, 'percent'],
    ]);
    expect(before.children[1]).toMatchObject({ includeBaseAmount: true, formula: 'base * 0.5' });
    const after = selectGroupTaxForDate(supplied, groupVersions, childVersions(), '2026-07-01');
    expect(after.children.map((x) => [x.id, x.amount, x.amountType])).toEqual([
      [2, 2.5, 'fixed'],
      [1, 8, 'percent'],
    ]);
    // Supplied group and children are not mutated, and results are new objects.
    expect(supplied.children.map((x) => x.amount)).toEqual([10, 10]);
    expect(before.children[0]).not.toBe(b);
    expect(before).not.toBe(supplied);
  });

  test('the materialized group computes through computeAll with groupTaxId preserved', () => {
    const supplied = group([child(1), child(2)]);
    const on = (date: string) =>
      computeAll({
        priceUnit: 100,
        quantity: 1,
        roundingMethod: 'round_per_line',
        taxes: [selectGroupTaxForDate(supplied, groupVersions, childVersions(), date)],
      });
    const june = on('2026-06-30');
    expect(june.taxesData.map((d) => [d.taxId, d.taxAmount, d.groupTaxId])).toEqual([
      [1, 10, 9],
      [2, 5, 9],
    ]);
    expect(june.totalIncluded).toBe(115);
    const july = on('2026-07-01');
    expect(july.taxesData.map((d) => [d.taxId, d.taxAmount, d.groupTaxId])).toEqual([
      [1, 8, 9],
      [2, 2.5, 9],
    ]);
    expect(july.totalIncluded).toBe(110.5);
  });

  test('a gap for the group or for a child errors with no fallback', () => {
    const supplied = group([child(1), child(2)]);
    const gappedGroup = [
      groupVersion(0, '2026-01-01', '2026-06-30'),
      groupVersion(0, '2026-08-01', null),
    ];
    expect(() =>
      selectGroupTaxForDate(supplied, gappedGroup, childVersions(), '2026-07-15'),
    ).toThrow(/no tax rate version covers document date 2026-07-15/);
    const gappedChild = new Map<number, readonly LeafTaxRateVersionInput[]>([
      [1, [percent(10, '2026-01-01', '2026-06-30'), percent(8, '2026-08-01', null)]],
      [2, childBVersions],
    ]);
    expect(() => selectGroupTaxForDate(supplied, groupVersions, gappedChild, '2026-07-15')).toThrow(
      /no tax rate version covers document date 2026-07-15/,
    );
  });

  test('a missing child version list is an explicit error naming the child', () => {
    const supplied = group([child(1), child(2)]);
    const missingB = new Map<number, readonly LeafTaxRateVersionInput[]>([
      [1, [percent(10, null, null)]],
    ]);
    try {
      selectGroupTaxForDate(supplied, groupVersions, missingB, '2026-03-01');
      throw new Error('expected selectGroupTaxForDate to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(TaxRateVersionError);
      expect((error as TaxRateVersionError).code).toBe('no_versions');
      expect((error as TaxRateVersionError).message).toContain('child tax 2');
    }
    const emptyB = new Map<number, readonly LeafTaxRateVersionInput[]>([
      [1, [percent(10, null, null)]],
      [2, []],
    ]);
    expect(() => selectGroupTaxForDate(supplied, groupVersions, emptyB, '2026-03-01')).toThrow(
      /child tax 2/,
    );
  });

  test('an empty group selects and computes to no tax rows without inventing children', () => {
    const supplied = group([]);
    const selected = selectGroupTaxForDate(supplied, groupVersions, new Map(), '2026-07-01');
    expect(selected).toEqual({ id: 9, sequence: 4, amountType: 'group', children: [] });
    const result = computeAll({
      priceUnit: 100,
      quantity: 1,
      roundingMethod: 'round_per_line',
      taxes: [selected],
    });
    expect(result.taxesData).toEqual([]);
  });

  test('a nested group child fails closed instead of recursing', () => {
    const nested = {
      id: 3,
      sequence: 3,
      amountType: 'group',
      children: [child(1)],
    } as unknown as TaxInput;
    const supplied = group([nested]);
    expect(() =>
      selectGroupTaxForDate(supplied, groupVersions, childVersions(), '2026-03-01'),
    ).toThrow(/nested group/i);
  });
});

describe('insufficient tax shape', () => {
  const leafTax: TaxInput = {
    id: 42,
    sequence: 3,
    amount: 10,
    amountType: 'percent',
    includeBaseAmount: false,
  };
  const groupTax: GroupTaxInput = {
    id: 9,
    sequence: 4,
    amountType: 'group',
    children: [{ id: 1, sequence: 1, amount: 10, amountType: 'percent', includeBaseAmount: false }],
  };
  const childMap = () =>
    new Map<number, readonly LeafTaxRateVersionInput[]>([[1, [percent(8, null, null)]]]);
  const codeOf = (fn: () => unknown): string => {
    try {
      fn();
    } catch (error) {
      if (error instanceof TaxRateVersionError) return error.code;
      throw error;
    }
    return 'no error';
  };

  test('leaf helper with a selected group version fails closed, without banning group versions', () => {
    const versions = [groupVersion(0, null, null)] as unknown as LeafTaxRateVersionInput[];
    // The metadata selector still selects the group version for the same tax and date.
    expect(selectTaxRateVersion(versions, '2026-07-01').amountType).toBe('group');
    expect(codeOf(() => selectTaxForDate(leafTax, versions, '2026-07-01'))).toBe(
      'insufficient_tax_shape',
    );
    expect(() => selectTaxForDate(leafTax, versions, '2026-07-01')).toThrow(/group version/);
    expect(() => selectTaxForDate(leafTax, versions, '2026-07-01')).toThrow(/adapter/);
  });

  test('leaf helper handed a group-shaped tax fails closed instead of corrupting it', () => {
    const shaped = groupTax as unknown as TaxInput;
    expect(codeOf(() => selectTaxForDate(shaped, [percent(8, null, null)], '2026-07-01'))).toBe(
      'insufficient_tax_shape',
    );
    expect(() => selectTaxForDate(shaped, [percent(8, null, null)], '2026-07-01')).toThrow(
      /group-shaped/,
    );
  });

  test('group helper handed a leaf-shaped tax fails closed', () => {
    const shaped = leafTax as unknown as GroupTaxInput;
    expect(
      codeOf(() =>
        selectGroupTaxForDate(shaped, [groupVersion(0, null, null)], childMap(), '2026-07-01'),
      ),
    ).toBe('insufficient_tax_shape');
  });

  test('group helper with a selected leaf version fails closed, while the same list selects both types by date', () => {
    const versions: TaxRateVersionInput[] = [
      groupVersion(0, null, '2026-06-30'),
      percent(8, '2026-07-01', null),
    ];
    // Metadata selection is not banned across the type change month by month.
    expect(selectTaxRateVersion(versions, '2026-06-30').amountType).toBe('group');
    expect(selectTaxRateVersion(versions, '2026-07-01').amountType).toBe('percent');
    const castVersions = versions as unknown as GroupTaxRateVersionInput[];
    // June selects the group version: the group helper materializes it fine.
    expect(
      selectGroupTaxForDate(groupTax, castVersions, childMap(), '2026-06-30').children[0]?.amount,
    ).toBe(8);
    // July selects the leaf version: only the group shape was supplied, so the helper refuses to invent leaf config.
    expect(
      codeOf(() => selectGroupTaxForDate(groupTax, castVersions, childMap(), '2026-07-01')),
    ).toBe('insufficient_tax_shape');
    expect(() => selectGroupTaxForDate(groupTax, castVersions, childMap(), '2026-07-01')).toThrow(
      /leaf/,
    );
  });

  test('group helper requires child versions as a Map, not a plain object', () => {
    const notAMap = { 1: [percent(8, null, null)] } as unknown as ReadonlyMap<
      number,
      readonly LeafTaxRateVersionInput[]
    >;
    expect(
      codeOf(() =>
        selectGroupTaxForDate(groupTax, [groupVersion(0, null, null)], notAMap, '2026-07-01'),
      ),
    ).toBe('invalid_version');
  });
});
