import { describe, expect, test } from 'bun:test';

import {
  FIXED_CHARGE_SUBTOTAL,
  TaxLike,
  FlowLineInput,
  getTaxSummary,
  getPaymentSubtotals,
  convertOssToFlow10,
  isLineForPaymentReporting,
} from '../index';

const tax20: TaxLike = { id: 1, amountType: 'percent', amount: 20 };
const tax10: TaxLike = { id: 2, amountType: 'percent', amount: 10 };
const fixed5: TaxLike = { id: 3, amountType: 'fixed', amount: 5 };
const taxesById = new Map([tax20, tax10, fixed5].map((tax) => [tax.id, tax]));

const line = (overrides: Partial<FlowLineInput> = {}): FlowLineInput => ({
  displayType: 'product',
  currencyRounding: 0.01,
  taxResult: {
    totalExcluded: 100,
    taxes: [{ id: 1, base: 100, amount: 20, taxIds: [] }],
  },
  usesForeignVat: false,
  taxesById,
  ...overrides,
});

describe('tax summary (pdp_flow_xml_builder.py:469-538)', () => {
  test('a taxed line fills its tax subtotal and the totals', () => {
    const summary = getTaxSummary([line()]);
    expect(summary.taxableAmountTotal).toBe(100);
    expect(summary.taxTotal).toBe(20);
    expect(summary.subtotals).toHaveLength(1);
    expect(summary.subtotals[0]).toMatchObject({
      key: 'tax:1',
      tax: tax20,
      taxableAmount: 100,
      taxAmount: 20,
    });
  });

  test('lines of the same tax aggregate into one subtotal', () => {
    const summary = getTaxSummary([
      line(),
      line({
        taxResult: { totalExcluded: 50, taxes: [{ id: 1, base: 50, amount: 10, taxIds: [] }] },
      }),
      line({
        taxResult: { totalExcluded: 200, taxes: [{ id: 2, base: 200, amount: 20, taxIds: [] }] },
      }),
    ]);
    expect(summary.taxableAmountTotal).toBe(350);
    expect(summary.taxTotal).toBe(50);
    expect(
      summary.subtotals.map((subtotal) => [
        subtotal.key,
        subtotal.taxableAmount,
        subtotal.taxAmount,
      ]),
    ).toEqual([
      ['tax:1', 150, 30],
      ['tax:2', 200, 20],
    ]);
  });

  test('a line without VAT is keyed none; fixed charges get their own key', () => {
    const noTax = getTaxSummary([line({ taxResult: { totalExcluded: 100, taxes: [] } })]);
    expect(noTax.subtotals[0]).toMatchObject({ key: 'none', tax: null, taxableAmount: 100 });
    expect(noTax.taxableAmountTotal).toBe(100);

    const fixedOnly = getTaxSummary([
      line({
        taxResult: { totalExcluded: 100, taxes: [{ id: 3, base: 0, amount: 5, taxIds: [] }] },
      }),
    ]);
    expect(fixedOnly.subtotals[0]).toMatchObject({
      key: FIXED_CHARGE_SUBTOTAL,
      taxableAmount: 105,
    });
    expect(fixedOnly.taxableAmountTotal).toBe(105);
    expect(fixedOnly.taxTotal).toBe(0);
  });

  test('a fixed charge already in a VAT base is not counted again', () => {
    const included = getTaxSummary([
      line({
        taxResult: {
          totalExcluded: 100,
          taxes: [
            { id: 1, base: 100, amount: 20, taxIds: [] },
            { id: 3, base: 0, amount: 5, taxIds: [1] },
          ],
        },
      }),
    ]);
    expect(included.subtotals.map((subtotal) => subtotal.key)).toEqual(['tax:1']);
    expect(included.taxableAmountTotal).toBe(100);

    const separate = getTaxSummary([
      line({
        taxResult: {
          totalExcluded: 100,
          taxes: [
            { id: 1, base: 100, amount: 20, taxIds: [] },
            { id: 3, base: 0, amount: 5, taxIds: [] },
          ],
        },
      }),
    ]);
    expect(separate.subtotals.map((subtotal) => subtotal.key)).toEqual([
      'tax:1',
      FIXED_CHARGE_SUBTOTAL,
    ]);
    expect(separate.taxableAmountTotal).toBe(105);
  });

  test('non-product and filtered lines are skipped', () => {
    expect(getTaxSummary([line({ displayType: 'note' })]).subtotals).toHaveLength(0);
    expect(
      getTaxSummary([line(), line({ taxResult: { totalExcluded: 999, taxes: [] } })], {
        lineValidation: (candidate) => candidate.taxResult.totalExcluded < 500,
      }).taxableAmountTotal,
    ).toBe(100);
  });

  test('aggregation groups summaries by the returned key', () => {
    const summaries = getTaxSummary(
      [
        line({ aggregationKey: 'a' }),
        line({
          aggregationKey: 'b',
          taxResult: { totalExcluded: 50, taxes: [{ id: 2, base: 50, amount: 5, taxIds: [] }] },
        }),
        line({
          aggregationKey: 'a',
          taxResult: { totalExcluded: 10, taxes: [{ id: 2, base: 10, amount: 1, taxIds: [] }] },
        }),
      ],
      { aggregation: (candidate) => candidate.aggregationKey ?? '' },
    );
    expect([...summaries.keys()]).toEqual(['a', 'b']);
    expect(summaries.get('a')?.taxableAmountTotal).toBe(110);
    expect(summaries.get('a')?.subtotals.map((subtotal) => subtotal.key)).toEqual([
      'tax:1',
      'tax:2',
    ]);
    expect(summaries.get('b')?.taxableAmountTotal).toBe(50);
  });

  test('tax category codes follow the line: fixed O, foreign VAT S, else the callback', () => {
    const getTaxCode = (tax: TaxLike | null) => ({
      code: tax ? 'S' : 'E',
      exemptionCode: tax ? null : 'VATEX-EU-132',
      exemptionReason: tax ? null : 'Exempt',
    });
    const summary = getTaxSummary(
      [
        line({
          taxResult: {
            totalExcluded: 100,
            taxes: [
              { id: 1, base: 100, amount: 20, taxIds: [] },
              { id: 3, base: 0, amount: 5, taxIds: [] },
            ],
          },
        }),
        line({
          usesForeignVat: true,
          taxResult: { totalExcluded: 10, taxes: [{ id: 2, base: 10, amount: 1, taxIds: [] }] },
        }),
      ],
      { getTaxCode },
    );
    const byKey = new Map(summary.subtotals.map((subtotal) => [subtotal.key, subtotal]));
    expect(byKey.get('tax:1')?.taxCategoryCode).toBe('S');
    expect(byKey.get(FIXED_CHARGE_SUBTOTAL)?.taxCategoryCode).toBe('O');
    expect(byKey.get('tax:2')?.taxCategoryCode).toBe('S');
    expect(byKey.get('tax:2')?.exemptionReason).toBeNull();
  });

  test('the exemption callback fills E subtotals', () => {
    const summary = getTaxSummary([line({ taxResult: { totalExcluded: 0, taxes: [] } })], {
      getTaxCode: () => ({ code: 'E', exemptionCode: 'VATEX-EU-132', exemptionReason: 'Exempt' }),
    });
    expect(summary.subtotals[0].taxCategoryCode).toBe('E');
    expect(summary.subtotals[0].exemptionCode).toBe('VATEX-EU-132');
    expect(summary.subtotals[0].exemptionReason).toBe('Exempt');
  });
});

describe('payment and B2C conversions (pdp_flow_xml_builder.py:154-270)', () => {
  test('payment subtotals are proportional to the reconciled amount', () => {
    const summary = getTaxSummary([line()]);
    expect(
      getPaymentSubtotals({ taxSummary: summary, partialAmount: 50, moveAmountTotal: 100 }),
    ).toEqual([{ key: 'tax:1', tax: tax20, taxAmount: 60 }]);
    expect(
      getPaymentSubtotals({ taxSummary: summary, partialAmount: 50, moveAmountTotal: 0 }),
    ).toEqual([{ key: 'tax:1', tax: tax20, taxAmount: 0 }]);
  });

  test('OSS taxes move to the zero-rate subtotal without their VAT', () => {
    const ossTax: TaxLike = { id: 9, amountType: 'percent', amount: 20, isOss: true };
    const summary = {
      taxableAmountTotal: 150,
      taxTotal: 25,
      subtotals: [
        {
          key: 'fixed_charge',
          tax: null,
          taxableAmount: 5,
          taxAmount: 0,
          taxCategoryCode: null,
          exemptionReason: null,
          exemptionCode: null,
        },
        {
          key: 'tax:9',
          tax: ossTax,
          taxableAmount: 100,
          taxAmount: 20,
          taxCategoryCode: 'S',
          exemptionReason: null,
          exemptionCode: null,
        },
        {
          key: 'tax:1',
          tax: tax20,
          taxableAmount: 50,
          taxAmount: 5,
          taxCategoryCode: 'S',
          exemptionReason: null,
          exemptionCode: null,
        },
      ],
    };
    expect(convertOssToFlow10(summary)).toEqual({
      taxableAmountTotal: 150,
      taxTotal: 5,
      subtotals: [
        {
          key: 'tax:1',
          tax: tax20,
          taxableAmount: 50,
          taxAmount: 5,
          taxCategoryCode: 'S',
          exemptionReason: null,
          exemptionCode: null,
        },
        {
          key: 'none',
          tax: null,
          taxableAmount: 105,
          taxAmount: 0,
          taxCategoryCode: null,
          exemptionReason: null,
          exemptionCode: null,
        },
      ],
    });
  });

  test('a payment-reported line is one with an on-payment tax', () => {
    expect(isLineForPaymentReporting(['on_invoice'])).toBe(false);
    expect(isLineForPaymentReporting(['on_payment'])).toBe(true);
    expect(isLineForPaymentReporting([null, 'on_payment'])).toBe(true);
    expect(isLineForPaymentReporting([])).toBe(false);
  });
});
