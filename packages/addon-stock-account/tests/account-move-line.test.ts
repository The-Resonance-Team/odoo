import { describe, expect, test } from 'bun:test';

import {
  computeCogsMoveIds,
  computeCogsQty,
  computeCogsValue,
  planCogsCorrection,
  type CogsValueInput,
  type AccountMovePriceUnit,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/account_move_line.py
// (pinned 67611077d3ee). Odoo cases:
// addons/stock_account/tests/test_account_move.py
// test_cogs_foreign_currency_invoice_no_date posts an invoice without date and
// asserts the COGS lines in the company currency (standard price 100);
// test_cogs_analytic_accounting asserts the analytic distribution reaches both
// COGS lines; test_stockvaluation.py
// test_journal_entry_with_packaging_uom_cogs sells 10 packs of 6 at a standard
// price of 10 and asserts 600 of COGS. The ORM writes, sudo, lock dates and
// `_get_cogs_lines_vals` are the caller's.

const cogsMove = (overrides: Partial<AccountMovePriceUnit> = {}): AccountMovePriceUnit => ({
  productId: 1n,
  value: 0,
  isStorable: true,
  isOut: false,
  quantityProductUom: 0,
  valuedQtySigned: 0,
  ...overrides,
});

const cogsValue = (overrides: Partial<CogsValueInput> = {}): CogsValueInput => ({
  productId: 1n,
  productUomIsZero: false,
  priceUnit: 25,
  standardPrice: 10,
  costMethod: 'standard',
  cogsMoves: [],
  fifoValue: 0,
  lineQuantityInProductUom: 5,
  moveType: 'out_invoice',
  ...overrides,
});

describe('computeCogsMoveIds (_compute_cogs_move_ids, :14-15)', () => {
  test('the compute always clears the field', () => {
    expect(computeCogsMoveIds()).toEqual([]);
  });
});

describe('computeCogsQty (_get_cogs_qty, :67-72)', () => {
  test('an invoice keeps the product-UoM quantity', () => {
    expect(computeCogsQty({ lineQuantityInProductUom: 5, moveType: 'out_invoice' })).toBe(5);
  });

  test('a customer refund negates it', () => {
    expect(computeCogsQty({ lineQuantityInProductUom: 5, moveType: 'out_refund' })).toBe(-5);
  });

  test('a vendor bill keeps it', () => {
    expect(computeCogsQty({ lineQuantityInProductUom: 5, moveType: 'in_invoice' })).toBe(5);
  });
});

describe('computeCogsValue (_get_cogs_value, :48-65)', () => {
  test('without a product the line price is kept', () => {
    expect(computeCogsValue(cogsValue({ productId: null }))).toBe(25);
  });

  test('with a zero quantity the line price is kept', () => {
    expect(computeCogsValue(cogsValue({ productUomIsZero: true }))).toBe(25);
  });

  test('a standard cost product uses its standard price', () => {
    expect(computeCogsValue(cogsValue())).toBe(10);
  });

  test('an average cost product uses its standard price', () => {
    expect(computeCogsValue(cogsValue({ costMethod: 'average' }))).toBe(10);
  });

  test('a FIFO product divides its FIFO value by the COGS quantity', () => {
    expect(computeCogsValue(cogsValue({ costMethod: 'fifo', fifoValue: 50 }))).toBe(10);
  });

  test('COGS stock moves use their include_consigned price unit', () => {
    expect(
      computeCogsValue(
        cogsValue({
          cogsMoves: [cogsMove({ value: -50, isOut: true, quantityProductUom: 5 })],
        }),
      ),
    ).toBe(10);
  });

  test('a refund stays positive after the absolute value', () => {
    expect(computeCogsValue(cogsValue({ moveType: 'out_refund' }))).toBe(10);
  });

  test('a pack of 6 values all 60 units at the unit price', () => {
    const lineQuantityInProductUom = 60;
    const priceUnit = computeCogsValue(cogsValue({ lineQuantityInProductUom }));
    expect(computeCogsQty({ lineQuantityInProductUom, moveType: 'out_invoice' })).toBe(60);
    expect(priceUnit).toBe(10);
    expect(lineQuantityInProductUom * priceUnit).toBe(600);
  });
});

describe('planCogsCorrection (_set_cogs, :17-46)', () => {
  const line = {
    lineId: 100n,
    moveId: 1n,
    accountId: 10n,
    cogsOriginId: 50n,
    balance: 5,
    productId: 7n,
  };
  const move = { moveId: 1n, name: 'INV/2026/0001', state: 'posted' as const, locked: false };
  const vals = {
    account_id: 10n,
    cogs_origin_id: 50n,
    product_id: 7n,
    balance: 20,
    analytic_distribution: { '2': 100 },
  };

  test('an open period adds the existing balance and writes in place', () => {
    expect(
      planCogsCorrection({
        lines: [line],
        originMoves: new Map([[50n, move]]),
        valsByOrigin: new Map([[50n, [vals]]]),
        productName: (id) => `P${id}`,
      }),
    ).toEqual({
      writes: [
        {
          lineId: 100n,
          vals: {
            account_id: 10n,
            cogs_origin_id: 50n,
            product_id: 7n,
            balance: 25,
            analytic_distribution: { '2': 100 },
          },
        },
      ],
      corrections: [],
    });
  });

  test('a locked period returns a named correction instead', () => {
    expect(
      planCogsCorrection({
        lines: [line],
        originMoves: new Map([[50n, { ...move, locked: true }]]),
        valsByOrigin: new Map([[50n, [vals]]]),
        productName: (id) => `P${id}`,
      }),
    ).toEqual({
      writes: [],
      corrections: [
        {
          vals: {
            account_id: 10n,
            cogs_origin_id: 50n,
            product_id: 7n,
            balance: 20,
            analytic_distribution: { '2': 100 },
            name: 'INV/2026/0001 - P7',
          },
        },
      ],
    });
  });

  test('without a matching line the product of the vals names the correction', () => {
    expect(
      planCogsCorrection({
        lines: [{ ...line, accountId: 99n }],
        originMoves: new Map([[50n, move]]),
        valsByOrigin: new Map([[50n, [vals]]]),
        productName: (id) => `P${id}`,
      }).corrections[0]?.vals.name,
    ).toBe('INV/2026/0001 - P7');
  });

  test('an unmatched line product falls back to the vals product', () => {
    expect(
      planCogsCorrection({
        lines: [{ ...line, productId: null }],
        originMoves: new Map([[50n, { ...move, locked: true }]]),
        valsByOrigin: new Map([[50n, [vals]]]),
        productName: (id) => `P${id}`,
      }).corrections[0]?.vals.name,
    ).toBe('INV/2026/0001 - P7');
  });

  test('a non-posted origin move is skipped', () => {
    expect(
      planCogsCorrection({
        lines: [line],
        originMoves: new Map([[50n, { ...move, state: 'draft' as const }]]),
        valsByOrigin: new Map([[50n, [vals]]]),
        productName: (id) => `P${id}`,
      }),
    ).toEqual({ writes: [], corrections: [] });
  });

  test('a line without an origin is skipped', () => {
    expect(
      planCogsCorrection({
        lines: [{ ...line, cogsOriginId: null }],
        originMoves: new Map(),
        valsByOrigin: new Map(),
        productName: (id) => `P${id}`,
      }),
    ).toEqual({ writes: [], corrections: [] });
  });

  test('an origin without a move is skipped', () => {
    expect(
      planCogsCorrection({
        lines: [line],
        originMoves: new Map(),
        valsByOrigin: new Map([[50n, [vals]]]),
        productName: (id) => `P${id}`,
      }),
    ).toEqual({ writes: [], corrections: [] });
  });
});
