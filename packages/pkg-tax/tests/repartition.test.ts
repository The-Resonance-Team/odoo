// Repartition lines, reverse charge and tags of `computeAll`. The amounts of the two reverse-charge cases
// are Odoo's literals (test_taxes_computation.py:496 and test_tax.py:78, compared with Object.is). The other
// tests check which line, account and tags are selected, not computed amounts: the amounts come from
// the vectors (tests/vectors/repartition.json, reverse-charge.json, tags.json).
import { describe, expect, test } from 'bun:test';

import {
  computeAll,
  computeBaseLinesTaxDetails,
  distributeDeltaAmountSmoothly,
  type TaxInput,
} from '@odoo/pkg-tax';

import { company, USD } from './document-helpers';
import { forDocument, REVERSE_CHARGE } from './repartition-fixtures';

const percent = (id: number, amount: number, extra: Partial<TaxInput> = {}): TaxInput => ({
  id,
  sequence: 1,
  amount,
  amountType: 'percent',
  includeBaseAmount: false,
  ...extra,
});
const at = (taxes: TaxInput[], extra: Partial<Parameters<typeof computeAll>[0]> = {}) =>
  computeAll({
    priceUnit: 100,
    quantity: 1,
    roundingMethod: 'round_per_line',
    taxes,
    ...extra,
  });
const exact = (got: readonly number[], want: readonly number[]): void => {
  expect(got.length).toBe(want.length);
  got.forEach((value, i) => expect(Object.is(value, want[i]!)).toBe(true));
};

describe('test_random_case_10_reverse_charge (test_taxes_computation.py:496)', () => {
  // `tax.price_include_override = 'tax_included'` changes nothing: reverse charge is never price included.
  for (const override of [undefined, 'tax_included'] as const) {
    test(`price_include_override ${override ?? 'unset'}`, () => {
      const result = at([
        percent(1, 21, { repartitionLines: REVERSE_CHARGE, priceIncludeOverride: override }),
      ]);
      exact([result.totalIncluded, result.totalExcluded], [100.0, 100.0]);
      exact(
        result.taxesData.map((d) => d.baseAmount),
        [100.0, 100.0],
      );
      exact(
        result.taxesData.map((d) => d.taxAmount),
        [21.0, -21.0],
      );
      expect(result.taxesData.map((d) => d.isReverseCharge)).toEqual([false, true]);
    });
  }
});

describe('test_repartition_line_in (test_tax.py:78)', () => {
  test('+100% and -100% tax lines give mirrored amounts', () => {
    const result = at([percent(1, 20, { repartitionLines: REVERSE_CHARGE })], { priceUnit: 1000 });
    exact([result.totalIncluded, result.totalExcluded], [1000, 1000]);
    exact(
      result.taxesData.map((d) => d.baseAmount),
      [1000, 1000],
    );
    exact(
      result.taxesData.map((d) => d.taxAmount),
      [200.0, -200.0],
    );
    expect(result.taxesData.map((d) => d.taxRepartitionLineId)).toEqual([2, 3]);
  });
});

describe('repartition line selection', () => {
  test('a tax without repartition lines has one default line: no account, no tag, no id', () => {
    const result = at([percent(1, 10)]);
    expect(result.taxesData.length).toBe(1);
    const [entry] = result.taxesData;
    expect(entry).toMatchObject({
      accountId: null,
      taxRepartitionLineId: null,
      useInTaxClosing: false,
      isReverseCharge: false,
      tagIds: [],
      taxIds: [],
    });
    expect(result.baseTags).toEqual([]);
  });

  test('test_distribute_delta_amount_smoothly_empty_target_factors (test_account_tax.py:622)', () => {
    expect(distributeDeltaAmountSmoothly(2, 0.03, [])).toEqual([]);
  });

  test('a tax with no tax line of a positive factor has no entry', () => {
    const lines = forDocument('invoice', [{ id: 1, factorPercent: -100, repartitionType: 'tax' }]);
    const result = at([percent(1, 10, { repartitionLines: lines })]);
    expect(result.taxesData.map((d) => d.isReverseCharge)).toEqual([true]);
    const baseOnly = forDocument('invoice', [
      { id: 1, factorPercent: 100, repartitionType: 'base' },
    ]);
    expect(at([percent(1, 10, { repartitionLines: baseOnly })]).taxesData).toEqual([]);
  });

  test('the invoice and the refund use their own lines, accounts and tags', () => {
    const lines = [
      ...forDocument('invoice', [
        { id: 1, factorPercent: 100, repartitionType: 'base', tagIds: ['tag_base_inv'] },
        {
          id: 2,
          factorPercent: 100,
          repartitionType: 'tax',
          accountId: 'acc_inv',
          tagIds: ['tag_inv'],
          useInTaxClosing: true,
        },
      ]),
      ...forDocument('refund', [
        { id: 3, factorPercent: 100, repartitionType: 'base', tagIds: ['tag_base_ref'] },
        {
          id: 4,
          factorPercent: 100,
          repartitionType: 'tax',
          accountId: 'acc_ref',
          tagIds: ['tag_ref'],
        },
      ]),
    ];
    const taxes = [percent(1, 10, { repartitionLines: lines })];
    const invoice = at(taxes);
    const refund = at(taxes, { isRefund: true });
    expect(invoice.baseTags).toEqual(['tag_base_inv']);
    expect(refund.baseTags).toEqual(['tag_base_ref']);
    expect(invoice.taxesData[0]).toMatchObject({
      taxRepartitionLineId: 2,
      accountId: 'acc_inv',
      tagIds: ['tag_inv'],
      useInTaxClosing: true,
    });
    expect(refund.taxesData[0]).toMatchObject({
      taxRepartitionLineId: 4,
      accountId: 'acc_ref',
      tagIds: ['tag_ref'],
      useInTaxClosing: false,
    });
    // A refund does not negate the amounts.
    expect(Object.is(refund.taxesData[0]!.taxAmount, invoice.taxesData[0]!.taxAmount)).toBe(true);
  });

  test('lines are ordered by (sequence, id), not by their position in the input', () => {
    const lines = forDocument('invoice', [
      { id: 9, factorPercent: 50, repartitionType: 'tax', sequence: 1 },
      { id: 8, factorPercent: 50, repartitionType: 'tax', sequence: 2 },
      { id: 7, factorPercent: 0, repartitionType: 'tax', sequence: 2 },
    ]);
    const result = at([percent(1, 10, { repartitionLines: lines })]);
    expect(result.taxesData.map((d) => d.taxRepartitionLineId)).toEqual([9, 7, 8]);
  });

  test('a line without an account counts in totalVoid, a line with an account does not', () => {
    const lines = forDocument('invoice', [
      { id: 1, factorPercent: 100, repartitionType: 'tax', accountId: 'acc' },
    ]);
    const withAccount = at([percent(1, 10, { repartitionLines: lines })]);
    expect(Object.is(withAccount.totalVoid, withAccount.totalExcluded)).toBe(true);
    const withoutAccount = at([percent(1, 10)]);
    expect(Object.is(withoutAccount.totalVoid, withoutAccount.totalIncluded)).toBe(true);
  });

  test('has_negative_factor is derived from the invoice lines only', () => {
    const refundOnly = [
      ...forDocument('invoice', [{ id: 1, factorPercent: 100, repartitionType: 'tax' }]),
      ...forDocument('refund', [{ id: 2, factorPercent: -100, repartitionType: 'tax' }]),
    ];
    const result = at([percent(1, 10, { repartitionLines: refundOnly })]);
    expect(result.taxesData.map((d) => d.isReverseCharge)).toEqual([false]);
  });
});

describe('tags', () => {
  const base = (id: number, tag: string) => ({
    id,
    factorPercent: 100,
    repartitionType: 'base' as const,
    tagIds: [tag],
  });
  const tax = (id: number, tag: string) => ({
    id,
    factorPercent: 100,
    repartitionType: 'tax' as const,
    tagIds: [tag],
  });
  const lines = (n: number) =>
    forDocument('invoice', [base(n * 10, `base_${n}`), tax(n * 10 + 1, `tax_${n}`)]);

  test('base tags are the product tags, then the base tags of each tax; a reverse entry adds none', () => {
    const taxes = [
      percent(1, 10, { sequence: 1, repartitionLines: lines(1) }),
      percent(2, 5, {
        sequence: 2,
        repartitionLines: [
          ...lines(2),
          ...forDocument('invoice', [{ id: 29, factorPercent: -100, repartitionType: 'tax' }]),
        ],
      }),
    ];
    const result = at(taxes, { productTagIds: ['product'] });
    expect(result.baseTags).toEqual(['product', 'base_1', 'base_2']);
  });

  test('a tax that includes its base amount also carries the base tags of the later base-affected taxes', () => {
    const taxes = [
      percent(1, 10, { sequence: 1, includeBaseAmount: true, repartitionLines: lines(1) }),
      percent(2, 5, { sequence: 2, repartitionLines: lines(2) }),
      percent(3, 7, { sequence: 3, isBaseAffected: false, repartitionLines: lines(3) }),
    ];
    const result = at(taxes, { productTagIds: ['product'] });
    expect(result.taxesData.map((d) => d.tagIds)).toEqual([
      ['product', 'tax_1', 'base_2'],
      ['product', 'tax_2'],
      ['product', 'tax_3'],
    ]);
    expect(result.taxesData.map((d) => d.taxIds)).toEqual([[2], [], []]);
  });
});

describe('a reverse-charge tax in a document', () => {
  // test_random_case_10_reverse_charge (test_taxes_computation.py:496): base 100, taxes 21 and -21.
  test('gives the original and the reverse entry', () => {
    const line = {
      id: 0,
      priceUnit: 100,
      quantity: 1,
      currency: USD,
      rate: 1.0,
      taxes: [percent(1, 21, { repartitionLines: REVERSE_CHARGE })],
    };
    const [result] = computeBaseLinesTaxDetails([line], company('round_per_line'));
    const { taxDetails } = result!;
    expect(taxDetails.taxesData.map((d) => [d.baseAmountCurrency, d.taxAmountCurrency])).toEqual([
      [100, 21],
      [100, -21],
    ]);
    expect(taxDetails.totalIncludedCurrency).toBe(100);
  });
});
