// Odoo 20 source: odoo-old/addons/purchase_stock/models/stock_move.py
// (:186-276). purchase_stock/tests/test_account.py and test_stock_valuation.py
// cover the bill valuation paths; the cases here are derived from the cited
// source lines.
import { describe, expect, test } from 'bun:test';

import {
  computeQuantityFromBill,
  computeValueFromAccountMove,
  computeValueFromBill,
  computeValueFromQuotation,
} from '../index';

import type { BillLineFacts, CandidateMove, ValuationPart } from '../index';

const uom = (id: bigint, factor: number) => ({ id, factor });
const unit = uom(1n, 1);
const dozen = uom(2n, 12);

const tax = (withAccount = true) => ({
  id: 1,
  sequence: 1,
  amount: 10,
  amountType: 'percent' as const,
  includeBaseAmount: false,
  repartitionLines: [
    {
      id: 1,
      factorPercent: 100,
      repartitionType: 'base' as const,
      documentType: 'invoice' as const,
    },
    {
      id: 2,
      factorPercent: 100,
      repartitionType: 'tax' as const,
      documentType: 'invoice' as const,
      ...(withAccount ? { accountId: 'tax-account' } : {}),
    },
  ],
});

const bill = (overrides: Partial<BillLineFacts> = {}): BillLineFacts => ({
  state: 'posted',
  moveType: 'in_invoice',
  priceSubtotal: 50,
  taxIds: [],
  priceUnit: 10,
  discount: 0,
  quantity: 5,
  currencyRate: 1,
  companyCurrencyRounding: 0.01,
  productUom: unit,
  ...overrides,
});

describe('computeValueFromBill (_get_value_from_bill, stock_move.py:240-252)', () => {
  test('without taxes the subtotal is converted and rounded', () => {
    expect(computeValueFromBill(bill({ priceSubtotal: 50, currencyRate: 2 }))).toBe(25);
  });

  test('with taxes the total without account is used', () => {
    expect(computeValueFromBill(bill({ taxIds: [tax()] }))).toBe(50);
    // A tax line without account adds its amount to total_void.
    expect(computeValueFromBill(bill({ taxIds: [tax(false)] }))).toBe(55);
  });
});

describe('computeQuantityFromBill (_get_quantity_from_bill, stock_move.py:254-256)', () => {
  test('the bill quantity is converted to the product UoM, rounded UP', () => {
    expect(
      computeQuantityFromBill({ quantity: 1, billUom: dozen, productUom: unit, digits: 2 }),
    ).toBe(12);
    expect(
      computeQuantityFromBill({ quantity: 1, billUom: unit, productUom: dozen, digits: 2 }),
    ).toBe(0.09);
  });
});

describe('computeValueFromAccountMove (_get_value_from_account_move, stock_move.py:186-238)', () => {
  const self = {
    id: 10n,
    productId: 1n,
    date: new Date('2026-02-01T00:00:00Z'),
    uom: unit,
    productUom: unit,
  };
  const current: ValuationPart = { value: 0, quantity: 0 };
  const input = (overrides: Partial<Parameters<typeof computeValueFromAccountMove>[0]> = {}) => ({
    current,
    hasPurchaseLine: true,
    billLines: [bill()],
    otherCandidateMoves: [],
    self,
    quantity: 10,
    digits: 2,
    ...overrides,
  });

  test('no purchase line keeps the existing valuation', () => {
    expect(computeValueFromAccountMove(input({ hasPurchaseLine: false }))).toEqual(current);
  });

  test('the description callback gets the value, quantity, unit name and bill names', () => {
    const details: unknown[] = [];
    const result = computeValueFromAccountMove(
      input({
        billNames: ['BILL/2026/0001'],
        unitName: 'Units',
        describe: (detail) => {
          details.push(detail);
          return 'rendered';
        },
      }),
    );
    expect(result.description).toBe('rendered');
    expect(details).toEqual([
      { value: 50, quantity: 5, unitName: 'Units', billNames: ['BILL/2026/0001'] },
    ]);
  });

  test('a posted bill values the requested quantity', () => {
    expect(computeValueFromAccountMove(input())).toEqual({ value: 50, quantity: 5 });
  });

  test('an unposted bill is ignored', () => {
    expect(computeValueFromAccountMove(input({ billLines: [bill({ state: 'draft' })] }))).toEqual(
      current,
    );
  });

  test('a refund line is deducted', () => {
    expect(
      computeValueFromAccountMove(
        input({
          billLines: [bill(), bill({ moveType: 'in_refund', quantity: 2, priceSubtotal: 20 })],
        }),
      ),
    ).toEqual({ value: 30, quantity: 3 });
  });

  test('a requested quantity below the billed quantity is proportional', () => {
    expect(computeValueFromAccountMove(input({ quantity: 2 }))).toEqual({ value: 20, quantity: 2 });
  });

  test('earlier moves of the same product take their quantity first', () => {
    const earlier: CandidateMove = {
      id: 5n,
      productId: 1n,
      date: new Date('2026-01-01T00:00:00Z'),
      isIn: true,
      isDropship: false,
      isOut: false,
      valuedQty: 2,
    };
    expect(computeValueFromAccountMove(input({ otherCandidateMoves: [earlier] }))).toEqual({
      value: 30,
      quantity: 3,
    });
  });

  test('later moves and other products are ignored', () => {
    const later: CandidateMove = {
      id: 11n,
      productId: 1n,
      date: new Date('2026-03-01T00:00:00Z'),
      isIn: true,
      isDropship: false,
      isOut: false,
      valuedQty: 4,
    };
    const otherProduct: CandidateMove = { ...later, id: 1n, productId: 2n };
    expect(
      computeValueFromAccountMove(input({ otherCandidateMoves: [later, otherProduct] })),
    ).toEqual({ value: 50, quantity: 5 });
  });

  test('an out move adds its valued quantity', () => {
    const out: CandidateMove = {
      id: 5n,
      productId: 1n,
      date: new Date('2026-01-01T00:00:00Z'),
      isIn: false,
      isDropship: false,
      isOut: true,
      valuedQty: 2,
    };
    expect(computeValueFromAccountMove(input({ otherCandidateMoves: [out] })).quantity).toBe(3);
  });

  test('when earlier moves cover the billed quantity the valuation is kept', () => {
    const earlier: CandidateMove = {
      id: 5n,
      productId: 1n,
      date: new Date('2026-01-01T00:00:00Z'),
      isIn: true,
      isDropship: false,
      isOut: false,
      valuedQty: 5,
    };
    expect(computeValueFromAccountMove(input({ otherCandidateMoves: [earlier] }))).toEqual(current);
  });
});

describe('computeValueFromQuotation (_get_value_from_quotation, stock_move.py:262-276)', () => {
  const input = (overrides: Partial<Parameters<typeof computeValueFromQuotation>[0]> = {}) => ({
    hasPurchaseLine: true,
    quantity: 10,
    priceUnit: 5,
    moveUom: unit,
    productUom: unit,
    movedQuantity: 4,
    digits: 2,
    ...overrides,
  });

  test('no purchase line has the empty valuation', () => {
    expect(computeValueFromQuotation(input({ hasPurchaseLine: false }))).toEqual({
      value: 0,
      quantity: 0,
    });
  });

  test('the requested quantity is capped by the moved quantity', () => {
    expect(computeValueFromQuotation(input())).toEqual({ value: 20, quantity: 4 });
    expect(computeValueFromQuotation(input({ quantity: 2 }))).toEqual({ value: 10, quantity: 2 });
  });

  test('the moved quantity is converted to the product UoM', () => {
    expect(
      computeValueFromQuotation(input({ quantity: 20, moveUom: dozen, movedQuantity: 1 })),
    ).toEqual({
      value: 60,
      quantity: 12,
    });
  });
});
