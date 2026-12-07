import { describe, expect, test } from 'bun:test';

import { computeMoveLineCurrencyId, computeMoveLineNames } from '../index';

import type { MoveLineNameLine } from '../index';

describe('_compute_currency_id (account_move_line.py:643-651)', () => {
  const base = {
    currencyId: 7,
    companyCurrencyId: 1,
    moveCurrencyId: 2,
    moveIsInvoice: false,
  } as const;

  test('a cogs line uses the company currency', () => {
    expect(computeMoveLineCurrencyId({ ...base, displayType: 'cogs', moveIsInvoice: true })).toBe(
      1,
    );
  });

  test('an invoice line uses the move currency', () => {
    expect(
      computeMoveLineCurrencyId({ ...base, displayType: 'product', moveIsInvoice: true }),
    ).toBe(2);
  });

  test('another line keeps its own currency, or falls back to the company one', () => {
    expect(computeMoveLineCurrencyId({ ...base, displayType: 'product' })).toBe(7);
    expect(computeMoveLineCurrencyId({ ...base, displayType: 'product', currencyId: null })).toBe(
      1,
    );
  });
});

describe('_compute_name (account_move_line.py:653-713)', () => {
  const move = {
    id: 10,
    inalterableHash: false as const,
    paymentReference: false as const,
    ref: false as const,
    moveType: 'out_invoice',
    invoicePaymentTermLineCount: 0,
  };
  const productLine = (overrides: Partial<MoveLineNameLine> = {}): MoveLineNameLine => ({
    id: 100,
    moveId: 10,
    displayType: 'product',
    productId: 5,
    journalType: 'sale',
    name: false,
    dateMaturity: null,
    origin: null,
    ...overrides,
  });
  const products = new Map([
    [5, { descriptionSale: 'A sold thing', descriptionPurchase: 'A bought thing' }],
  ]);

  test('a sale line takes the sale description, a purchase line the purchase one', () => {
    expect(computeMoveLineNames({ lines: [productLine()], moves: [move], products }).get(100)).toBe(
      'A sold thing',
    );
    expect(
      computeMoveLineNames({
        lines: [productLine({ journalType: 'purchase' })],
        moves: [move],
        products,
      }).get(100),
    ).toBe('A bought thing');
  });

  test('a line without product keeps its name', () => {
    const names = computeMoveLineNames({
      lines: [productLine({ productId: null, name: 'kept' })],
      moves: [move],
      products,
    });
    expect(names.get(100)).toBe('kept');
  });

  test('a section line is never renamed', () => {
    const names = computeMoveLineNames({
      lines: [productLine({ displayType: 'line_section', name: 'Section' })],
      moves: [move],
      products,
    });
    expect(names.get(100)).toBe('Section');
  });

  test('an inalterable move keeps its names', () => {
    const names = computeMoveLineNames({
      lines: [productLine()],
      moves: [{ ...move, inalterableHash: 'abc' }],
      products,
    });
    expect(names.get(100)).toBe(false);
  });

  test('a payment term line is named from the ref and the payment reference', () => {
    const names = computeMoveLineNames({
      lines: [productLine({ displayType: 'payment_term', productId: null, name: false })],
      moves: [{ ...move, ref: 'INV/1', paymentReference: 'F/1' }],
      products,
    });
    expect(names.get(100)).toBe('INV/1 - F/1');
  });

  test('several installments number the payment term lines by maturity', () => {
    const lines = [
      productLine({
        id: 1,
        displayType: 'payment_term',
        productId: null,
        dateMaturity: '2026-02-01',
      }),
      productLine({
        id: 2,
        displayType: 'payment_term',
        productId: null,
        dateMaturity: '2026-01-01',
      }),
    ];
    const names = computeMoveLineNames({
      lines,
      moves: [{ ...move, paymentReference: 'F/1', invoicePaymentTermLineCount: 2 }],
      products,
    });
    expect(names.get(2)).toBe('F/1 installment #1');
    expect(names.get(1)).toBe('F/1 installment #2');
  });

  test('a stored line whose name already matches is left alone', () => {
    const lines = [
      productLine({ name: 'A sold thing', origin: { name: 'A sold thing', productId: 5 } }),
    ];
    expect(computeMoveLineNames({ lines, moves: [move], products }).get(100)).toBe('A sold thing');
  });

  test('a changed product recomputes the name', () => {
    const productsTwo = new Map([
      [5, { descriptionSale: 'New', descriptionPurchase: false as const }],
      [6, { descriptionSale: 'Old', descriptionPurchase: false as const }],
    ]);
    const lines = [productLine({ name: 'Old', origin: { name: 'Old', productId: 6 } })];
    expect(computeMoveLineNames({ lines, moves: [move], products: productsTwo }).get(100)).toBe(
      'New',
    );
  });
});
