import { describe, expect, test } from 'bun:test';

import { getTaxSubTotalNodes } from '../index';

describe('tax subtotal nodes (pdp_flow_xml_builder.py:561-580)', () => {
  const summary = {
    taxableAmountTotal: 100,
    taxTotal: 20,
    subtotals: [
      {
        key: 'tax:1',
        tax: { id: 1, amountType: 'percent', amount: 20 },
        taxableAmount: 100.123,
        taxAmount: 20.005,
        taxCategoryCode: 'S',
        exemptionReason: null,
        exemptionCode: null,
      },
      {
        key: 'fixed_charge',
        tax: null,
        taxableAmount: 5,
        taxAmount: 0,
        taxCategoryCode: 'O',
        exemptionReason: null,
        exemptionCode: null,
      },
      {
        key: 'tax:2',
        tax: { id: 2, amountType: 'percent', amount: 0 },
        taxableAmount: 10,
        taxAmount: 0,
        taxCategoryCode: 'E',
        exemptionReason: 'Exempt',
        exemptionCode: 'VATEX-EU-132',
      },
    ],
  };

  test('amounts are rounded to 2 decimals and the exemption reason is added when present', () => {
    expect(getTaxSubTotalNodes({ taxSummary: summary, usesForeignVat: false })).toEqual([
      {
        TaxableAmount: { _text: 100.12 },
        TaxAmount: { _text: 20.01 },
        TaxCategory: { Code: { _text: 'S' }, Percent: { _text: 20 } },
      },
      {
        TaxableAmount: { _text: 5 },
        TaxAmount: { _text: 0 },
        TaxCategory: { Code: { _text: 'O' }, Percent: { _text: 0 } },
      },
      {
        TaxableAmount: { _text: 10 },
        TaxAmount: { _text: 0 },
        TaxCategory: {
          Code: { _text: 'E' },
          Percent: { _text: 0 },
          TaxExemptionReason: { _text: 'Exempt' },
          TaxExemptionReasonCode: { _text: 'VATEX-EU-132' },
        },
      },
    ]);
  });

  test('a foreign VAT registration zeroes the VAT and percent', () => {
    const nodes = getTaxSubTotalNodes({ taxSummary: summary, usesForeignVat: true });
    expect(nodes[0].TaxAmount).toEqual({ _text: 0 });
    expect((nodes[0].TaxCategory as Record<string, unknown>).Percent).toEqual({ _text: 0 });
  });
});
