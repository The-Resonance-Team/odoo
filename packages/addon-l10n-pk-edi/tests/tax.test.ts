import { describe, expect, test } from 'bun:test';

import {
  aggregatePkTaxDetails,
  computePkLineTaxValues,
  pkTaxValues,
  pkTotalTaxGroup,
} from '@odoo/addon-l10n-pk-edi';
import type { CompanyInput, CurrencyInput, TaxInput } from '@odoo/pkg-tax';

// account_tax.py:7-13 and account_move.py:158-203 (Odoo 20 @ 67611077d3ee).
const currency: CurrencyInput = { id: 1, rounding: 0.01, decimalPlaces: 2 };
const company: CompanyInput = { currency, taxCalculationRoundingMethod: 'round_per_line' };

const gst18: TaxInput = {
  id: 10,
  sequence: 1,
  amount: 18,
  amountType: 'percent',
  includeBaseAmount: false,
};
const gst5: TaxInput = {
  id: 11,
  sequence: 2,
  amount: 5,
  amountType: 'percent',
  includeBaseAmount: false,
};
const further4: TaxInput = {
  id: 12,
  sequence: 3,
  amount: 4,
  amountType: 'percent',
  includeBaseAmount: false,
};
const withheld10: TaxInput = {
  id: 13,
  sequence: 4,
  amount: -10,
  amountType: 'percent',
  includeBaseAmount: false,
  isWithholdingTax: true,
};

function baseLine(taxes: readonly TaxInput[], priceUnit = 100) {
  return {
    id: 1,
    isInvoice: true,
    directionSign: 1,
    invoiceCurrencyRate: 1,
    priceUnit,
    quantity: 1,
    discount: 0,
    amountCurrency: 0,
    balance: 0,
    taxes,
    currency,
  };
}

describe('pkTotalTaxGroup (account_tax.py:7-13)', () => {
  test('withholding wins over further tax, which wins over sales tax', () => {
    expect(pkTotalTaxGroup({ isWithholdingTax: true, isFurtherTax: true })).toBe(
      'withholding_tax_total',
    );
    expect(pkTotalTaxGroup({ isWithholdingTax: true })).toBe('withholding_tax_total');
    expect(pkTotalTaxGroup({ isFurtherTax: true })).toBe('further_tax_total');
    expect(pkTotalTaxGroup({})).toBe('sales_tax_total');
  });
});

describe('aggregatePkTaxDetails (account_move.py:158-166)', () => {
  test('each bucket keeps its rates and sums its amounts', () => {
    const grouped = aggregatePkTaxDetails(
      [
        { tax: { id: 10, amount: 18 }, taxAmount: 18 },
        { tax: { id: 11, amount: 5 }, taxAmount: 5 },
        { tax: { id: 12, amount: 4 }, taxAmount: 4 },
        { tax: { id: 13, amount: -10, isWithholdingTax: true }, taxAmount: -10 },
      ],
      new Set([12]),
    );
    expect(grouped).toEqual({
      sales_tax_total: { rates: [18, 5], amount: 23 },
      further_tax_total: { rates: [4], amount: 4 },
      withholding_tax_total: { rates: [-10], amount: -10 },
    });
  });

  test('a bucket exists only once a tax of it appears', () => {
    const grouped = aggregatePkTaxDetails([{ tax: { id: 10, amount: 18 }, taxAmount: 18 }]);
    expect(Object.keys(grouped)).toEqual(['sales_tax_total']);
  });
});

describe('pkTaxValues (account_move.py:193-203)', () => {
  test('the defaults are zero, the sales rates stay a list', () => {
    expect(pkTaxValues({})).toEqual({
      salesTaxRates: [],
      salesTaxTotal: 0,
      furtherTaxTotal: 0,
      withholdingTaxTotal: 0,
    });
    expect(
      pkTaxValues({
        sales_tax_total: { rates: [18, 5], amount: 23 },
        further_tax_total: { rates: [4], amount: 4 },
        withholding_tax_total: { rates: [-10], amount: -10 },
      }),
    ).toEqual({
      salesTaxRates: [18, 5],
      salesTaxTotal: 23,
      furtherTaxTotal: 4,
      withholdingTaxTotal: -10,
    });
  });
});

describe('computePkLineTaxValues (account_move.py:167-203)', () => {
  test('an 18% line reports its rate and amount', () => {
    expect(computePkLineTaxValues(baseLine([gst18]), company)).toEqual({
      salesTaxRates: [18],
      salesTaxTotal: 18,
      furtherTaxTotal: 0,
      withholdingTaxTotal: 0,
    });
  });

  test('every sales tax keeps its own rate while the amount is one total', () => {
    const values = computePkLineTaxValues(baseLine([gst18, gst5]), company);
    expect(values.salesTaxRates).toEqual([18, 5]);
    expect(values.salesTaxTotal).toBe(23);
  });

  test('further tax is split out by its tax id', () => {
    const values = computePkLineTaxValues(baseLine([gst18, further4]), company, new Set([12]));
    expect(values.salesTaxTotal).toBe(18);
    expect(values.furtherTaxTotal).toBe(4);
    expect(values.salesTaxRates).toEqual([18]);
  });

  test('withholding tax is computed and kept apart', () => {
    const values = computePkLineTaxValues(baseLine([gst18, withheld10]), company);
    expect(values.salesTaxTotal).toBe(18);
    expect(values.withholdingTaxTotal).toBe(-10);
  });

  test('a tax-included 3rd Schedule line still reports the 18% tax amount', () => {
    const included: TaxInput = { ...gst18, priceIncludeOverride: 'tax_included' };
    const values = computePkLineTaxValues(baseLine([included], 118), company);
    expect(values.salesTaxRates).toEqual([18]);
    expect(values.salesTaxTotal).toBe(18);
  });
});
