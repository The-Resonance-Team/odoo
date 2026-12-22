import { describe, expect, test } from 'bun:test';

import {
  computeBoeLineValues,
  wizardTotals,
  type BoeInvoiceLine,
  type BoeStockMove,
  type BoeWizardLineData,
} from '@odoo/addon-l10n-in-boe';

function invoiceLine(overrides: Partial<BoeInvoiceLine> = {}): BoeInvoiceLine {
  return {
    id: 101,
    quantity: 10,
    priceSubtotal: 2000,
    purchaseLineId: 55,
    purchaseOrderId: 77,
    ...overrides,
  };
}

function stockMove(overrides: Partial<BoeStockMove> = {}): BoeStockMove {
  return {
    id: 301,
    originId: null,
    productId: 12,
    quantity: 10,
    purchaseLineId: 55,
    purchaseUnitPrice: 200,
    purchaseInvoiceLineIds: [101],
    ...overrides,
  };
}

function compute(
  overrides: {
    invoiceLines?: readonly BoeInvoiceLine[];
    existingLines?: readonly BoeWizardLineData[];
    pickingMoves?: readonly BoeStockMove[];
    rate?: number;
  } = {},
) {
  return computeBoeLineValues({
    invoiceLines: overrides.invoiceLines ?? [invoiceLine()],
    existingLines: overrides.existingLines ?? [],
    pickingMoves: overrides.pickingMoves ?? [stockMove()],
    rate: overrides.rate ?? 1,
  });
}

describe('computeBoeLineValues', () => {
  // l10n_in_boe tests/test_l10n_in_boe_flow.py: PO 10 x 200, receipt 10,
  // bill 10 x 200, rate 1 -> assessable 2000.
  test('the Odoo flow vector: 2000 with rate 1, no duty and no taxes', () => {
    expect(compute()).toEqual([
      {
        stockMoveId: 301,
        productId: 12,
        assessableValue: 2000,
        customDuty: 0,
        taxIds: [],
      },
    ]);
  });

  test('the rate divides the assessable value, and no rate gives 0', () => {
    expect(compute({ rate: 2 })[0].assessableValue).toBe(1000);
    expect(compute({ rate: 0 })[0].assessableValue).toBe(0);
  });

  test('averages the unit prices of the purchase line bill lines', () => {
    const invoiceLines = [
      invoiceLine({ id: 101, quantity: 2, priceSubtotal: 400 }),
      invoiceLine({ id: 102, quantity: 4, priceSubtotal: 1200 }),
    ];
    const move = stockMove({ purchaseInvoiceLineIds: [101, 102] });
    expect(compute({ invoiceLines, pickingMoves: [move] })[0].assessableValue).toBe(2500);
  });

  test('a bill line without a unit price falls back to the purchase line price', () => {
    const move = stockMove({ purchaseUnitPrice: 400, purchaseInvoiceLineIds: [101, 999] });
    expect(compute({ pickingMoves: [move] })[0].assessableValue).toBe(3000);
  });

  test('a move without bill lines uses the purchase line price', () => {
    const move = stockMove({ purchaseUnitPrice: 250, purchaseInvoiceLineIds: [] });
    expect(compute({ pickingMoves: [move] })[0].assessableValue).toBe(2500);
  });

  test('a bill line without quantity or purchase line is not priced', () => {
    const invoiceLines = [invoiceLine({ id: 101, quantity: 0 })];
    const move = stockMove({ purchaseUnitPrice: 200, purchaseInvoiceLineIds: [101] });
    expect(compute({ invoiceLines, pickingMoves: [move] })[0].assessableValue).toBe(2000);
  });

  test('rounds the bill unit price to 2 digits', () => {
    const invoiceLines = [invoiceLine({ id: 101, quantity: 3, priceSubtotal: 100 })];
    const move = stockMove({ quantity: 1, purchaseInvoiceLineIds: [101] });
    expect(compute({ invoiceLines, pickingMoves: [move] })[0].assessableValue).toBe(33.33);
  });

  test('quantity multiplies the unit price', () => {
    expect(compute({ pickingMoves: [stockMove({ quantity: 3 })] })[0].assessableValue).toBe(600);
    expect(compute({ pickingMoves: [stockMove({ quantity: 0 })] })[0].assessableValue).toBe(0);
  });

  test('preserves the custom duty and taxes of an existing line by stock move id', () => {
    const existingLines = [{ stockMoveId: 301, customDuty: 500, taxIds: [9] }];
    expect(compute({ existingLines })).toEqual([
      {
        stockMoveId: 301,
        productId: 12,
        assessableValue: 2000,
        customDuty: 500,
        taxIds: [9],
      },
    ]);
  });

  test('preserved data is keyed by the origin id of a transient move', () => {
    const existingLines = [{ stockMoveId: 300, customDuty: 500, taxIds: [9] }];
    const move = stockMove({ id: 301, originId: 300 });
    expect(compute({ existingLines, pickingMoves: [move] })[0]).toMatchObject({
      stockMoveId: 301,
      customDuty: 500,
      taxIds: [9],
    });
    expect(
      compute({ existingLines, pickingMoves: [stockMove({ originId: 999 })] })[0],
    ).toMatchObject({ customDuty: 0, taxIds: [] });
  });

  test('keeps one line per stock move in input order', () => {
    const moves = [stockMove({ id: 301 }), stockMove({ id: 302, productId: 13 })];
    expect(compute({ pickingMoves: moves }).map((line) => line.stockMoveId)).toEqual([301, 302]);
  });
});

describe('wizardTotals', () => {
  test('sums the custom duty and tax of every line and adds both', () => {
    expect(
      wizardTotals([
        { customDuty: 500, taxAmount: 450 },
        { customDuty: 0, taxAmount: 10 },
      ]),
    ).toEqual({ totalCustomDuty: 500, totalTax: 460, totalAmount: 960 });
  });

  test('no lines is all zeros', () => {
    expect(wizardTotals([])).toEqual({ totalCustomDuty: 0, totalTax: 0, totalAmount: 0 });
  });
});
