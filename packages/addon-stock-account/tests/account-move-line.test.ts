import { describe, expect, test } from 'bun:test';

import { computeCogsMoveIds, planCogsCorrection } from '../index';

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

describe('computeCogsMoveIds (_compute_cogs_move_ids, :14-15)', () => {
  test('the compute always clears the field', () => {
    expect(computeCogsMoveIds()).toEqual([]);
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
