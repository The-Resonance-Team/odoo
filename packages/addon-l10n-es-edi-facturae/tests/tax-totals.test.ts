import { describe, expect, test } from 'bun:test';

import { computeInvoiceTaxTotals } from '@odoo/addon-l10n-es-edi-facturae';

// Source: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py:495-511
// and the expected documents under tests/data/ (Odoo 20 @ 67611077d3ee).

const currency = { currencyRounding: 0.01, companyCurrencyRounding: 0.01 };

describe('computeInvoiceTaxTotals (account_move.py:495-511)', () => {
  test('the totals of expected_out_invoice_negative.xml', () => {
    const totals = computeInvoiceTaxTotals(
      [
        {
          groupingKey: { taxRate: 21 },
          taxRecord: { amount: 21 },
          baseAmountCurrency: 900,
          baseAmount: 900,
          taxAmountCurrency: 189,
          taxAmount: 189,
        },
        {
          groupingKey: { taxRate: -15 },
          taxRecord: { amount: -15 },
          baseAmountCurrency: 900,
          baseAmount: 900,
          taxAmountCurrency: -135,
          taxAmount: -135,
        },
      ],
      currency,
    );
    expect(totals.TotalTaxOutputs).toBe(189);
    expect(totals.TotalTaxesWithheld).toBe(135);
    expect(totals.TaxOutputs).toHaveLength(1);
    expect(totals.TaxesWithheld).toHaveLength(1);
    expect(totals.TaxesWithheld[0]?.TaxAmount.TotalAmount).toBe(135);
  });

  test('the withheld total is positive, as expected_out_invoice_withhold.xml', () => {
    const totals = computeInvoiceTaxTotals(
      [
        {
          groupingKey: { taxRate: -15 },
          taxRecord: { amount: -15 },
          baseAmountCurrency: 100,
          baseAmount: 100,
          taxAmountCurrency: -15,
          taxAmount: -15,
        },
      ],
      currency,
    );
    expect(totals.TotalTaxOutputs).toBe(0);
    expect(totals.TotalTaxesWithheld).toBe(15);
  });

  test('an entry without a grouping key or a tax record is skipped', () => {
    const totals = computeInvoiceTaxTotals(
      [
        {
          groupingKey: null,
          taxRecord: { amount: 21 },
          baseAmountCurrency: 100,
          baseAmount: 100,
          taxAmountCurrency: 21,
          taxAmount: 21,
        },
        {
          groupingKey: { taxRate: 21 },
          taxRecord: null,
          baseAmountCurrency: 100,
          baseAmount: 100,
          taxAmountCurrency: 21,
          taxAmount: 21,
        },
      ],
      currency,
    );
    expect(totals).toEqual({
      TaxOutputs: [],
      TaxesWithheld: [],
      TotalTaxOutputs: 0,
      TotalTaxesWithheld: 0,
    });
  });
});
