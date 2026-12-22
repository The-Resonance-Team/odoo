import { describe, expect, test } from 'bun:test';

import {
  amountsFromTag,
  amountsFromTagInPlnCurrency,
  baseAmountOutsideCountry,
  baseAmountReverseCharge,
  baseAmountsFromTag,
  buildTaxSummary,
  directionSign,
  normalizeTagName,
  p12TaxCode,
  type TaggedMoveLine,
} from '@odoo/addon-l10n-pl-edi';

function line(overrides: Partial<TaggedMoveLine> = {}): TaggedMoveLine {
  return {
    tagNames: [],
    taxIds: [],
    amountCurrency: 0,
    priceSubtotal: 0,
    balance: 0,
    ...overrides,
  };
}

// account_move.py:155-222.
describe('tag names and P_12 codes', () => {
  test('the leading sign of a tag name is stripped', () => {
    expect(normalizeTagName('+K_19')).toBe('K_19');
    expect(normalizeTagName('-K_19')).toBe('K_19');
    expect(normalizeTagName(null)).toBe('');
  });

  test('compute_p_12 priority order (account_move.py:186-222)', () => {
    const cases: [string[], string][] = [
      [['K_21', 'K_19'], '0 WDT'],
      [['K_22'], '0 EX'],
      [['K_31'], 'oo'],
      [['K_12'], 'np II'],
      [['K_11'], 'np I'],
      [['OSS_Base'], 'np I'],
      [['K_10'], 'zw'],
      [['K_13'], '0 KR'],
      [['K_19'], '23'],
      [['K_17'], '8'],
      [['K_15'], '5'],
      [[], 'zw'],
    ];
    for (const [tags, expected] of cases) {
      expect(p12TaxCode(tags)).toBe(expected);
    }
  });
});

describe('tag amounts (account_move.py:158-185)', () => {
  test('amounts are minus the sum of amount_currency', () => {
    const lines = [
      line({ tagNames: ['K_19'], amountCurrency: 100 }),
      line({ tagNames: ['K_19'], amountCurrency: 50 }),
      line({ tagNames: ['K_17'], amountCurrency: 7 }),
    ];
    expect(amountsFromTag(lines, 'K_19')).toBe(-150);
    expect(amountsFromTag(lines, 'K_10')).toBe(0);
    expect(Object.is(amountsFromTag(lines, 'K_10'), -0)).toBe(false);
  });

  test('OSS base lines have a tax, OSS tax lines do not', () => {
    const lines = [
      line({ tagNames: ['OSS_Base'], taxIds: [1], amountCurrency: -100 }),
      line({ tagNames: ['OSS_Base'], amountCurrency: -50 }),
      line({ tagNames: ['OSS_Tax'], taxIds: [1], amountCurrency: -20 }),
      line({ tagNames: ['OSS_Tax'], amountCurrency: -10 }),
    ];
    expect(amountsFromTag(lines, 'OSS_Base')).toBe(100);
    expect(amountsFromTag(lines, 'OSS_Tax')).toBe(10);
  });

  test('base amounts follow direction_sign', () => {
    const lines = [
      line({ tagNames: ['K_19'], priceSubtotal: 100 }),
      line({ tagNames: ['K_19'], priceSubtotal: 50 }),
    ];
    expect(baseAmountsFromTag(lines, 'K_19', 1)).toBe(-150);
    expect(baseAmountsFromTag(lines, 'K_19', -1)).toBe(150);
    expect(directionSign('out_invoice')).toBe(1);
    expect(directionSign('out_refund')).toBe(1);
    expect(directionSign('entry')).toBe(1);
    expect(directionSign('in_invoice')).toBe(-1);
    expect(directionSign('in_refund')).toBe(-1);
  });

  test('the reverse-charge base is the K_31 base', () => {
    const lines = [line({ tagNames: ['K_31'], priceSubtotal: 500 })];
    expect(baseAmountReverseCharge(lines, 1)).toBe(-500);
  });

  test('the outside-country base excludes K_12 and OSS', () => {
    const lines = [
      line({ tagNames: ['K_11'], priceSubtotal: 100 }),
      line({ tagNames: ['K_11', 'K_12'], priceSubtotal: 40 }),
      line({ tagNames: ['K_11', 'OSS_Base'], priceSubtotal: 20 }),
      line({ tagNames: ['K_10'], priceSubtotal: 5 }),
    ];
    expect(baseAmountOutsideCountry(lines, 1)).toBe(-100);
    expect(baseAmountOutsideCountry(lines, -1)).toBe(100);
  });

  test('PLN conversion uses the largest-balance line rate', () => {
    const lines = [line({ tagNames: ['K_19'], amountCurrency: -30 })];
    const invoiceLines = [
      { balance: 10, amountCurrency: 5 },
      { balance: -200, amountCurrency: -100 },
    ];
    expect(amountsFromTagInPlnCurrency(lines, 'K_19', invoiceLines, false)).toBe(60);
    expect(amountsFromTagInPlnCurrency(lines, 'K_19', invoiceLines, true)).toBe(30);
    expect(() =>
      amountsFromTagInPlnCurrency(lines, 'K_19', [{ balance: 1, amountCurrency: 0 }], false),
    ).toThrow('division by zero');
  });
});

describe('tax summary (account_move.py:250-258)', () => {
  test('groups are keyed by the integer rate and later duplicates win', () => {
    const summary = buildTaxSummary({
      first: [
        { taxGroupAmountType: 'percent', taxGroupAmount: 23, taxGroupBaseAmount: 100 },
        { taxGroupAmountType: 'percent', taxGroupAmount: 8, taxGroupBaseAmount: 50 },
      ],
      second: [{ taxGroupAmountType: 'percent', taxGroupAmount: 23, taxGroupBaseAmount: 200 }],
    });
    expect(summary).toEqual({
      '23': { net: '200.00', tax: '23.00' },
      '8': { net: '50.00', tax: '8.00' },
    });
  });

  test('non-percent and zero groups map to rate 0 and float_repr is half-even', () => {
    const summary = buildTaxSummary({
      groups: [
        { taxGroupAmountType: 'fixed', taxGroupAmount: 12, taxGroupBaseAmount: 0.125 },
        { taxGroupAmountType: 'percent', taxGroupAmount: 0, taxGroupBaseAmount: 1 },
      ],
    });
    expect(summary).toEqual({ '0': { net: '1.00', tax: '0.00' } });
    expect(
      buildTaxSummary({
        g: [{ taxGroupAmountType: 'percent', taxGroupAmount: 0, taxGroupBaseAmount: 0.125 }],
      }),
    ).toEqual({
      '0': { net: '0.12', tax: '0.00' },
    });
  });
});
