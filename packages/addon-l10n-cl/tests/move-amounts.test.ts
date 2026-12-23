import { describe, expect, test } from 'bun:test';

import { moveAmounts, type ClCurrencyInfo, type ClMoveAmountsInput } from '@odoo/addon-l10n-cl';

const CLP: ClCurrencyInfo = { name: 'CLP', decimalPlaces: 0, rounding: 1 };
const USD: ClCurrencyInfo = { name: 'USD', decimalPlaces: 2, rounding: 0.01 };

const baseInput: ClMoveAmountsInput = {
  moveType: 'out_invoice',
  amountTotal: 1190,
  amountTotalSigned: -1190,
  currency: CLP,
  companyCurrency: CLP,
  documentTypeIsExport: false,
  lines: [
    {
      taxLine: null,
      displayType: 'product',
      taxSiiCodes: [14],
      balance: -1000,
      amountCurrency: -1000,
    },
    {
      taxLine: { siiCode: 14, amount: 19 },
      displayType: 'tax',
      taxSiiCodes: [],
      balance: -190,
      amountCurrency: -190,
    },
  ],
  globalDiscountLines: [{ name: 'Discount', priceSubtotal: -1000, balance: -1000, taxIds: [5] }],
};

describe('moveAmounts (account_move.py:190-259), domestic same currency', () => {
  test('sums VAT and taxable/exempt subtotals with the out-invoice sign', () => {
    expect(moveAmounts(baseInput)).toEqual({
      mainCurrency: CLP,
      vatAmount: 190,
      subtotalAmountTaxable: 1000,
      subtotalAmountExempt: 0,
      totalAmount: 1190,
      mainCurrencyRound: 0,
      mainCurrencyName: false,
      globalDiscounts: [
        {
          name: 'Discount',
          globalDiscountMainValue: 1000,
          globalDiscountSecondValue: false,
          taxIds: [5],
        },
      ],
      vatPercent: '19.00',
    });
  });

  test('an exempt product line accumulates the exempt subtotal', () => {
    const values = moveAmounts({
      ...baseInput,
      lines: [
        {
          taxLine: null,
          displayType: 'product',
          taxSiiCodes: [],
          balance: -500,
          amountCurrency: -500,
        },
        {
          taxLine: null,
          displayType: 'product',
          taxSiiCodes: [14],
          balance: -700,
          amountCurrency: -700,
        },
      ],
    });
    expect(values.subtotalAmountExempt).toBe(500);
    expect(values.subtotalAmountTaxable).toBe(700);
    expect(values.vatAmount).toBe(0);
    expect(values.vatPercent).toBe(false);
  });

  test('a bill (in_invoice) keeps the positive sign', () => {
    const values = moveAmounts({
      ...baseInput,
      moveType: 'in_invoice',
      amountTotal: 1190,
      amountTotalSigned: 1190,
    });
    expect(values.vatAmount).toBe(-190);
    expect(values.subtotalAmountTaxable).toBe(-1000);
    expect(values.totalAmount).toBe(1190);
  });
});

describe('moveAmounts, domestic in another currency', () => {
  const input: ClMoveAmountsInput = {
    ...baseInput,
    currency: USD,
    companyCurrency: CLP,
    amountTotal: 100,
    amountTotalSigned: -92000,
    lines: [
      {
        taxLine: null,
        displayType: 'product',
        taxSiiCodes: [14],
        balance: -90000,
        amountCurrency: -100,
      },
      {
        taxLine: { siiCode: 14, amount: 19 },
        displayType: 'tax',
        taxSiiCodes: [],
        balance: -2000,
        amountCurrency: -2.22,
      },
    ],
  };

  test('reports both currencies: main CLP (balance), second USD (amount_currency)', () => {
    const values = moveAmounts(input);
    expect(values.mainCurrency).toEqual(CLP);
    expect(values.totalAmount).toBe(92000);
    expect(values.secondCurrency).toEqual({
      subtotalAmountTaxable: 100,
      subtotalAmountExempt: 0,
      vatAmount: 2.22,
      totalAmount: 100,
      roundCurrency: 2,
      name: 'USD',
      rate: 920,
    });
    expect(values.vatAmount).toBe(2000);
    expect(values.subtotalAmountTaxable).toBe(90000);
  });
});

describe('moveAmounts, export document', () => {
  const input: ClMoveAmountsInput = {
    ...baseInput,
    documentTypeIsExport: true,
    currency: USD,
    companyCurrency: CLP,
    amountTotal: 100,
    amountTotalSigned: -92000,
    normalizeCurrencyName: (name) => name,
    lines: [
      {
        taxLine: null,
        displayType: 'product',
        taxSiiCodes: [14],
        balance: -90000,
        amountCurrency: -100,
      },
      {
        taxLine: { siiCode: 14, amount: 19 },
        displayType: 'tax',
        taxSiiCodes: [],
        balance: -2000,
        amountCurrency: -2.22,
      },
    ],
    globalDiscountLines: [{ name: 'Discount', priceSubtotal: -1000, balance: -800, taxIds: [] }],
  };

  test('swaps the main and second currencies and keeps amount_total for the main total', () => {
    const values = moveAmounts(input);
    expect(values.mainCurrency).toEqual(USD);
    expect(values.mainCurrencyName).toBe('USD');
    expect(values.mainCurrencyRound).toBe(2);
    expect(values.totalAmount).toBe(100);
    expect(values.secondCurrency).toEqual({
      subtotalAmountTaxable: 90000,
      subtotalAmountExempt: 0,
      vatAmount: 2000,
      totalAmount: 92000,
      roundCurrency: 0,
      name: 'CLP',
      rate: 920,
    });
    expect(values.vatAmount).toBe(2.22);
    // Export: the main discount value comes from price_subtotal, the second from balance.
    expect(values.globalDiscounts[0]).toEqual({
      name: 'Discount',
      globalDiscountMainValue: 1000,
      globalDiscountSecondValue: 800,
      taxIds: [],
    });
  });
});
