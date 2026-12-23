import { describe, expect, test } from 'bun:test';

import {
  computeArWithholdingAmount,
  isArPurchaseWithholding,
  type ArWithholdingAmountInput,
  type EarningsScaleLine,
} from '@odoo/addon-l10n-ar-withholding';
import { roundCurrency } from '@odoo/pkg-currency';

import { withholdingTax } from './tax-fixtures';

const NORMAL_SCALE: readonly EarningsScaleLine[] = [
  { toAmount: 8000, percentage: 5 },
  { toAmount: 16000, percentage: 9 },
  { toAmount: 24000, percentage: 12 },
  { toAmount: 32000, percentage: 15 },
  { toAmount: 48000, percentage: 19 },
  { toAmount: 64000, percentage: 23 },
  { toAmount: 96000, percentage: 27 },
  { toAmount: 999999999, percentage: 31 },
];

/** The scale-119 first brackets, enough for the accumulation vectors. */
const SCALE_119: readonly EarningsScaleLine[] = [
  { toAmount: 71000, percentage: 5 },
  { toAmount: 142000, percentage: 9 },
];

function input(
  overrides: Partial<ArWithholdingAmountInput> & Pick<ArWithholdingAmountInput, 'tax'>,
): ArWithholdingAmountInput {
  return {
    baseAmount: 0,
    withholdingTaxType: 'earnings',
    nonTaxableAmount: 0,
    minimumThreshold: 0,
    convertToArs: (amount) => amount,
    convertFromArs: (amount) => amount,
    roundingMethod: 'round_per_line',
    ...overrides,
  };
}

describe('which lines take the Argentine computation', () => {
  test('only an AR purchase withholding', () => {
    expect(isArPurchaseWithholding({ countryCode: 'AR', typeTaxUse: 'purchase' })).toBe(true);
    expect(isArPurchaseWithholding({ countryCode: 'AR', typeTaxUse: 'sale' })).toBe(false);
    expect(isArPurchaseWithholding({ countryCode: 'UY', typeTaxUse: 'purchase' })).toBe(false);
    expect(isArPurchaseWithholding({ countryCode: null, typeTaxUse: 'purchase' })).toBe(false);
  });
});

describe('earnings regime at a rate', () => {
  test('the non-taxable amount is taken off before the rate', () => {
    // Odoo test_earnings_withholding_applied: (30,000 - 7,870) * 6%.
    const result = computeArWithholdingAmount(
      input({
        baseAmount: 30000,
        tax: withholdingTax(-6),
        nonTaxableAmount: 7870,
      }),
    );
    expect(result.netAmountArs).toBe(22130);
    expect(result.amount).toBeCloseTo(1327.8, 6);
  });

  test('the month accumulation raises the base and lowers the amount already withheld', () => {
    // Second Odoo payment: (30,000 + 40,000 - 7,870) * 6% - 1,327.8 = 2,400.
    const result = computeArWithholdingAmount(
      input({
        baseAmount: 40000,
        tax: withholdingTax(-6),
        nonTaxableAmount: 7870,
        samePeriodBase: 30000,
        samePeriodWithheld: 1327.8,
      }),
    );
    expect(result.netAmountArs).toBe(62130);
    expect(result.amount).toBeCloseTo(2400, 6);
  });

  test('a refund lowers the accumulation and gives back what was withheld', () => {
    // Odoo test_earnings_accumulation_nets_a_refund: February holds a refund only.
    const result = computeArWithholdingAmount(
      input({
        baseAmount: 10000,
        tax: withholdingTax(-6),
        nonTaxableAmount: 7870,
        samePeriodBase: -10000,
        samePeriodWithheld: -127.8,
      }),
    );
    expect(result.netAmountArs).toBe(0);
    expect(result.amount).toBeCloseTo(127.8, 6);
  });

  test('the accumulation converts to ARS when the company currency is not ARS', () => {
    const result = computeArWithholdingAmount(
      input({
        baseAmount: 1000,
        tax: withholdingTax(-10),
        samePeriodBase: 100,
        convertAccumulationToArs: (amount) => amount * 2,
      }),
    );
    expect(result.netAmountArs).toBe(1200);
    expect(result.amount).toBeCloseTo(120, 6);
  });

  test('the base never drops below zero', () => {
    const result = computeArWithholdingAmount(
      input({ baseAmount: 5000, tax: withholdingTax(-10), nonTaxableAmount: 10000 }),
    );
    expect(result.netAmountArs).toBe(0);
    expect(result.amount).toBe(0);
  });

  test('IIBB total is levied on the VAT-included base', () => {
    // Odoo test_two_withholdings_one_payment: -10% of 1,210.
    const result = computeArWithholdingAmount(
      input({
        baseAmount: 1210,
        tax: withholdingTax(-10),
        withholdingTaxType: 'iibb_total',
      }),
    );
    expect(result.amount).toBeCloseTo(121, 6);
  });

  test('the tax amount is rounded at the currency precision', () => {
    // Odoo test_withholding_amounts: -4.5% of 156,087 = 7,023.915 -> 7,023.92.
    const result = computeArWithholdingAmount(
      input({ baseAmount: 156087, tax: withholdingTax(-4.5), withholdingTaxType: 'iibb_untaxed' }),
    );
    expect(result.amount).toBe(7023.92);
  });
});

describe('earnings scale regime', () => {
  test('the scale replaces the rate', () => {
    // Odoo test_earnings_withholding_applied_with_scale: 30,000 - 10,000 non-taxable.
    const result = computeArWithholdingAmount(
      input({
        baseAmount: 30000,
        tax: withholdingTax(-1),
        withholdingTaxType: 'earnings_scale',
        scaleLines: NORMAL_SCALE,
        nonTaxableAmount: 10000,
      }),
    );
    expect(result.netAmountArs).toBe(20000);
    expect(result.amount).toBe(1600);
  });

  test('the second payment accumulates and deducts the first scale amount', () => {
    const result = computeArWithholdingAmount(
      input({
        baseAmount: 40000,
        tax: withholdingTax(-1),
        withholdingTaxType: 'earnings_scale',
        scaleLines: NORMAL_SCALE,
        nonTaxableAmount: 10000,
        samePeriodBase: 30000,
        samePeriodWithheld: 1600,
      }),
    );
    expect(result.netAmountArs).toBe(60000);
    expect(result.amount).toBe(7480);
  });

  test('a tax below the minimum threshold is zero', () => {
    // Odoo test_earnings_withholding_applied_with_scale_and_minimun_withholdable_amount_set.
    const result = computeArWithholdingAmount(
      input({
        baseAmount: 30000,
        tax: withholdingTax(-1),
        withholdingTaxType: 'earnings_scale',
        scaleLines: NORMAL_SCALE,
        nonTaxableAmount: 10000,
        minimumThreshold: 2000,
      }),
    );
    expect(result.amount).toBe(0);
  });

  test('the first accumulation payment stays under the non-taxable minimum', () => {
    // Odoo test_earnings_scale_119_accumulation_below_threshold_first_payment.
    const result = computeArWithholdingAmount(
      input({
        baseAmount: 82644.63,
        tax: withholdingTax(-1),
        withholdingTaxType: 'earnings_scale',
        scaleLines: SCALE_119,
        nonTaxableAmount: 160000,
      }),
    );
    expect(result.amount).toBe(0);
  });
});

describe('foreign currency lines', () => {
  const convertToArs = (amount: number) => roundCurrency(amount * 100, 0.01);
  const convertFromArs = (amount: number) => roundCurrency(amount / 100, 0.001);

  test('the non-taxable minimum is in pesos while the line is in USD', () => {
    // Odoo test_earnings_78_non_taxable_amount_paid_in_foreign_currency:
    // 6,050 USD = 605,000 ARS, of which 500,000 untaxed; 2% above 224,000 = 5,520 ARS => 55.20 USD.
    const result = computeArWithholdingAmount(
      input({
        baseAmount: 5000,
        tax: withholdingTax(-2),
        nonTaxableAmount: 224000,
        convertToArs,
        convertFromArs,
      }),
    );
    expect(result.netAmountArs).toBe(276000);
    expect(result.amount).toBeCloseTo(55.2, 6);
  });

  test('a scale withheld in ARS converts back to the line currency', () => {
    // Odoo test_earnings_scale_119_accumulation_paid_in_foreign_currency:
    // 826.446 USD = 82,644.6 ARS accumulated with 82,644.63 ARS;
    // (165,289.23 - 160,000) * 5% = 264.46 ARS => 2.645 USD.
    const result = computeArWithholdingAmount(
      input({
        baseAmount: 826.446,
        tax: withholdingTax(-1),
        withholdingTaxType: 'earnings_scale',
        scaleLines: SCALE_119,
        nonTaxableAmount: 160000,
        samePeriodBase: 82644.63,
        convertToArs,
        convertFromArs,
      }),
    );
    expect(result.netAmountArs).toBeCloseTo(5289.23, 6);
    expect(result.amount).toBeCloseTo(2.645, 3);
  });
});
