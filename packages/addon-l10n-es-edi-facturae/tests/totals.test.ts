import { describe, expect, test } from 'bun:test';

import {
  getTaxNodeFromTaxData,
  getTotalGrossAmountBeforeTaxes,
  prepareInvoiceLine,
  sumInvoiceLineGrossAmounts,
} from '@odoo/addon-l10n-es-edi-facturae';

// Sources: odoo-old/addons/l10n_es_edi_facturae/models/account_move.py:286-302,
// :324-390 and :471-517, with the expected documents under tests/data/
// (Odoo 20 @ 67611077d3ee).

const currency = { currencyRounding: 0.01, companyCurrencyRounding: 0.01 };

describe('getTaxNodeFromTaxData (account_move.py:286-302)', () => {
  test('a 21% output tax, as expected_ac_document.xml', () => {
    expect(
      getTaxNodeFromTaxData(
        {
          taxRecord: { amount: 21 },
          baseAmountCurrency: 100,
          baseAmount: 100,
          taxAmountCurrency: 21,
          taxAmount: 21,
        },
        { round: true, ...currency },
      ),
    ).toEqual({
      taxRecord: { amount: 21 },
      TaxRate: '21.000',
      TaxableBase: { TotalAmount: 100, EquivalentInEuros: 100 },
      TaxAmount: { TotalAmount: 21, EquivalentInEuros: 21 },
    });
  });

  test('a negative rate flips the tax amount positive, as expected_out_invoice_withhold.xml', () => {
    const node = getTaxNodeFromTaxData(
      {
        taxRecord: { amount: -15 },
        baseAmountCurrency: 100,
        baseAmount: 100,
        taxAmountCurrency: -15,
        taxAmount: -15,
      },
      { round: true, ...currency },
    );
    expect(node.TaxRate).toBe('15.000');
    expect(node.TaxAmount).toEqual({ TotalAmount: 15, EquivalentInEuros: 15 });
  });

  test('raw amounts when round is off', () => {
    const node = getTaxNodeFromTaxData(
      {
        taxRecord: { amount: 21 },
        rawBaseAmountCurrency: 100.004,
        rawBaseAmount: 100.004,
        rawTaxAmountCurrency: 20.996,
        rawTaxAmount: 20.996,
      },
      currency,
    );
    expect(node.TaxableBase).toEqual({ TotalAmount: 100, EquivalentInEuros: 100 });
    expect(node.TaxAmount).toEqual({ TotalAmount: 21, EquivalentInEuros: 21 });
  });

  test('a missing amount is an error', () => {
    expect(() => getTaxNodeFromTaxData({ taxRecord: { amount: 21 } }, currency)).toThrow(
      'Missing rawBaseAmountCurrency',
    );
  });

  test('the rate keeps three decimals', () => {
    expect(
      getTaxNodeFromTaxData(
        {
          taxRecord: { amount: 5.2 },
          baseAmountCurrency: 10,
          baseAmount: 10,
          taxAmountCurrency: 0.52,
          taxAmount: 0.52,
        },
        { round: true, ...currency },
      ).TaxRate,
    ).toBe('5.200');
  });
});

const line = {
  label: 'product_a',
  quantity: 1,
  priceUnit: 100,
  discount: 0,
  uomCode: '01',
  fileDate: '2023-01-01',
  rawTotalExcludedCurrency: 100,
  aggregatedValues: [
    {
      taxRecord: { amount: 21 },
      rawBaseAmountCurrency: 100,
      rawBaseAmount: 100,
      rawTaxAmountCurrency: 21,
      rawTaxAmount: 21,
    },
  ],
  ...currency,
};

describe('prepareInvoiceLine (account_move.py:324-390)', () => {
  test('the line of expected_ac_document.xml', () => {
    expect(prepareInvoiceLine({ ...line, ref: null })).toEqual({
      ReceiverTransactionReference: null,
      FileReference: null,
      ReceiverContractReference: null,
      FileDate: '2023-01-01',
      ItemDescription: 'product_a',
      Quantity: 1,
      UnitOfMeasure: '01',
      DiscountsAndRebates: [],
      Charges: [],
      GrossAmount: 100,
      TotalCost: 100,
      UnitPriceWithoutTax: 100,
      TaxesOutputs: [
        {
          taxRecord: { amount: 21 },
          TaxRate: '21.000',
          TaxableBase: { TotalAmount: 100, EquivalentInEuros: 100 },
          TaxAmount: { TotalAmount: 21, EquivalentInEuros: 21 },
        },
      ],
      TaxesWithheld: [],
    });
  });

  test('a 10% discount becomes a discount entry', () => {
    const values = prepareInvoiceLine({
      ...line,
      priceUnit: 1000,
      discount: 10,
      rawTotalExcludedCurrency: 900,
      aggregatedValues: [],
    });
    expect(values.TotalCost).toBe(1000);
    expect(values.GrossAmount).toBe(900);
    expect(values.UnitPriceWithoutTax).toBe(1000);
    expect(values.DiscountsAndRebates).toEqual([
      { DiscountReason: '/', DiscountRate: '10.00', DiscountAmount: 100 },
    ]);
    expect(values.Charges).toEqual([]);
  });

  test('a negative discount becomes a charge', () => {
    const values = prepareInvoiceLine({
      ...line,
      priceUnit: 1210,
      discount: -10,
      rawTotalExcludedCurrency: 1210,
      aggregatedValues: [],
    });
    expect(values.TotalCost).toBe(1100);
    expect(values.Charges).toEqual([{ ChargeReason: '/', ChargeRate: '10.00', ChargeAmount: 110 }]);
  });

  test('a 100% discount uses price * quantity as the total cost', () => {
    const values = prepareInvoiceLine({
      ...line,
      priceUnit: 1000,
      quantity: 2,
      discount: 100,
      rawTotalExcludedCurrency: 0,
      aggregatedValues: [],
    });
    expect(values.GrossAmount).toBe(0);
    expect(values.TotalCost).toBe(2000);
    expect(values.UnitPriceWithoutTax).toBe(1000);
    expect(values.DiscountsAndRebates).toEqual([
      { DiscountReason: '/', DiscountRate: '100.00', DiscountAmount: 2000 },
    ]);
  });

  test('a zero quantity has a zero unit price', () => {
    const values = prepareInvoiceLine({ ...line, quantity: 0, aggregatedValues: [] });
    expect(values.UnitPriceWithoutTax).toBe(0);
  });

  test('a sale order client reference wins over the invoice ref', () => {
    const values = prepareInvoiceLine({
      ...line,
      ref: 'INV/2023/00001',
      saleOrderClientOrderRef: 'SO/2023/00002',
      aggregatedValues: [],
    });
    expect(values.ReceiverTransactionReference).toBe('SO/2023/00002');
    expect(values.FileReference).toBe('INV/2023/00001');
    expect(values.ReceiverContractReference).toBe('INV/2023/00001');
  });

  test('a positive tax is an output, a negative one is withheld', () => {
    const values = prepareInvoiceLine({
      ...line,
      aggregatedValues: [
        {
          taxRecord: { amount: 21 },
          rawBaseAmountCurrency: 100,
          rawBaseAmount: 100,
          rawTaxAmountCurrency: 21,
          rawTaxAmount: 21,
        },
        {
          taxRecord: { amount: -15 },
          rawBaseAmountCurrency: 100,
          rawBaseAmount: 100,
          rawTaxAmountCurrency: -15,
          rawTaxAmount: -15,
        },
      ],
    });
    expect(values.TaxesOutputs.map((node) => node.TaxRate)).toEqual(['21.000']);
    expect(values.TaxesWithheld.map((node) => node.TaxRate)).toEqual(['15.000']);
  });
});

describe('totals arithmetic', () => {
  test('the gross total is the running sum of the lines', () => {
    expect(sumInvoiceLineGrossAmounts([{ GrossAmount: 100 }, { GrossAmount: 900 }])).toBe(1000);
    expect(sumInvoiceLineGrossAmounts([])).toBe(0);
  });

  test('TotalGrossAmountBeforeTaxes subtracts discounts and adds surcharges', () => {
    expect(
      getTotalGrossAmountBeforeTaxes({
        totalGrossAmount: 1000,
        totalGeneralDiscounts: 50,
        totalGeneralSurcharges: 20,
      }),
    ).toBe(970);
  });
});
