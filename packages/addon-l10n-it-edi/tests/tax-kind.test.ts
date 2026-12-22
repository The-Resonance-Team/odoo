import { describe, expect, test } from 'bun:test';
import {
  EXEMPT_REASON_TAG_MAPPING,
  filterTaxKind,
  isNegSplitPayment,
  isSplitPaymentTax,
  onchangeWithholdingType,
  PENSION_FUND_TYPE_SELECTION,
  searchTaxForImport,
  validateWithholding,
  WITHHOLDING_REASON_SELECTION,
  WITHHOLDING_TYPE_SELECTION,
} from '@odoo/addon-l10n-it-edi';

const vat = { amount: 22 };
const withholding = { amount: -20, withholdingType: 'RT02', withholdingReason: 'A' };
const enasarco = {
  amount: -4,
  withholdingType: 'RT04',
  withholdingReason: 'ZO',
  pensionFundType: 'TC07',
};
const pension = { amount: 4, pensionFundType: 'TC02' };

describe('Italian tax kinds', () => {
  test('the selection lists match Odoo', () => {
    // account_tax.py:4-71.
    expect(WITHHOLDING_TYPE_SELECTION.map(([code]) => code)).toEqual([
      'RT01',
      'RT02',
      'RT03',
      'RT04',
      'RT05',
      'RT06',
    ]);
    expect(WITHHOLDING_REASON_SELECTION[0]).toEqual([
      'A',
      '[A] Autonomous work in the fields of art or profession',
    ]);
    expect(WITHHOLDING_REASON_SELECTION.at(-1)).toEqual(['ZO', '[ZO] Other reason']);
    expect(PENSION_FUND_TYPE_SELECTION).toHaveLength(22);
  });

  test('filter_kind separates VAT, withholding and pension fund taxes', () => {
    // account_tax.py:80-101.
    const taxes = [vat, withholding, enasarco, pension];
    expect(filterTaxKind(taxes, 'withholding')).toEqual([withholding, enasarco]);
    expect(filterTaxKind(taxes, 'withholding_no_enasarco')).toEqual([withholding]);
    expect(filterTaxKind(taxes, 'pension_fund')).toEqual([enasarco, pension]);
    expect(filterTaxKind(taxes, 'vat', taxes)).toEqual([vat]);
    expect(filterTaxKind(taxes, 'unknown')).toEqual([]);
  });

  test('a VAT child with a negative amount is not a VAT for the filters', () => {
    expect(filterTaxKind([{ amount: -22 }], 'vat')).toEqual([]);
  });

  test('onchange clears the reason without a type', () => {
    // account_tax.py:103-107.
    expect(onchangeWithholdingType({ withholdingType: false, withholdingReason: 'A' })).toEqual({
      withholdingReason: false,
    });
    expect(onchangeWithholdingType({ withholdingType: 'RT02', withholdingReason: 'A' })).toEqual({
      withholdingReason: 'A',
    });
  });

  test('withholding validation mirrors every Odoo constraint', () => {
    // account_tax.py:109-120.
    expect(
      validateWithholding({
        name: 'ok',
        amount: -20,
        withholdingType: 'RT02',
        withholdingReason: 'A',
      }),
    ).toEqual({ ok: true });
    expect(
      validateWithholding({
        name: 't',
        amount: 20,
        withholdingType: 'RT02',
        withholdingReason: 'A',
      }),
    ).toEqual({
      ok: false,
      message: "Tax 't' has a withholding type so the amount must be negative.",
    });
    expect(validateWithholding({ name: 't', amount: -20, withholdingType: 'RT02' })).toEqual({
      ok: false,
      message: "Tax 't' has a withholding type, so the withholding reason must also be specified",
    });
    expect(validateWithholding({ name: 't', amount: -20, withholdingReason: 'A' })).toEqual({
      ok: false,
      message: "Tax 't' has a withholding reason, so the withholding type must also be specified",
    });
    expect(
      validateWithholding({
        name: 't',
        amount: -20,
        withholdingType: 'RT04',
        withholdingReason: 'ZO',
      }),
    ).toEqual({
      ok: false,
      message:
        "Tax 't' has one of withholding and pension fund types that do not relate to ENASARCO, and one that does.",
    });
    expect(
      validateWithholding({
        name: 't',
        amount: -20,
        withholdingType: 'RT04',
        withholdingReason: 'A',
        pensionFundType: 'TC07',
      }),
    ).toEqual({
      ok: false,
      message:
        "Tax 't' has withholding type ENASARCO, the withholding reason should be [ZO] - Other reason.",
    });
    expect(
      validateWithholding({
        name: 't',
        amount: -20,
        withholdingType: 'RT04',
        withholdingReason: 'ZO',
        pensionFundType: 'TC07',
      }),
    ).toEqual({ ok: true });
  });

  test('split payment needs a VE38 tag intersection', () => {
    // l10n_it account_tax.py:57-74.
    expect(isSplitPaymentTax(new Set(['+22']), new Set(['+22', 'VE38']))).toBe(true);
    expect(isSplitPaymentTax(new Set(['+10']), new Set(['+22']))).toBe(false);
    expect(isSplitPaymentTax(new Set(), new Set(['+22']))).toBe(false);
    expect(isSplitPaymentTax(new Set(['+22']), null)).toBe(false);
  });

  test('a negative split payment tax is skipped', () => {
    // account_move.py:616-623.
    const isSplit = (tax: { amount: number }) => tax.amount === 22;
    expect(
      isNegSplitPayment({
        tax: { amount: -22 },
        group: { children: [{ amount: 22 }] },
        childrenSplitPayment: isSplit,
      }),
    ).toBe(true);
    expect(
      isNegSplitPayment({ tax: { amount: -22 }, group: null, childrenSplitPayment: isSplit }),
    ).toBe(false);
    expect(
      isNegSplitPayment({
        tax: { amount: 22 },
        group: { children: [{ amount: 22 }] },
        childrenSplitPayment: isSplit,
      }),
    ).toBe(false);
    expect(
      isNegSplitPayment({
        tax: { amount: -22 },
        group: { children: [{ amount: 10 }] },
        childrenSplitPayment: isSplit,
      }),
    ).toBe(false);
  });

  test('exempt reason mapping is Odoo’s', () => {
    // account_move.py:237-251.
    expect(EXEMPT_REASON_TAG_MAPPING).toEqual({
      'N3.2': 'VJ3',
      'N3.3': 'VJ1',
      'N6.1': 'VJ6',
      'N6.2': 'VJ7',
      'N6.3': 'VJ12',
      'N6.4': 'VJ13',
      'N6.5': 'VJ14',
      'N6.6': 'VJ15',
      'N6.7': 'VJ16',
      'N6.8': 'VJ17',
    });
  });

  test('tax search for import prefers the reverse-charge repartition tag', () => {
    // account_move.py:1475-1499.
    const taxes = [
      { amount: 22, exemptReason: false as const, repartitionFactors: [100, 100] },
      {
        amount: -22,
        exemptReason: false as const,
        repartitionFactors: [100, -100],
        repartitionTagNames: ['vj3'],
      },
    ];
    expect(searchTaxForImport(taxes, 22, false)).toBe(taxes[0]);
    expect(searchTaxForImport(taxes, 0, 'N3.2')).toBe(taxes[1]);
    expect(searchTaxForImport(taxes, 99, false)).toBeUndefined();
  });
});
