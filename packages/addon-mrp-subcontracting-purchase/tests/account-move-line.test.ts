import { describe, expect, test } from 'bun:test';

import { computeSubcontractCogsMoveIds } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting_purchase/models/account_move_line.py:9-17.

describe('computeSubcontractCogsMoveIds (account_move_line.py:9-17)', () => {
  test('adds finished moves of the same product for each subcontract production', () => {
    expect(
      computeSubcontractCogsMoveIds({
        currentCogsMoveIds: [1n],
        purchaseLineMoves: [
          {
            id: 10n,
            productId: 100n,
            productions: [
              {
                finishedMoves: [
                  { id: 50n, productId: 100n },
                  { id: 51n, productId: 200n },
                ],
              },
            ],
          },
          {
            id: 11n,
            productId: 200n,
            productions: [{ finishedMoves: [{ id: 51n, productId: 200n }] }],
          },
        ],
      }),
    ).toEqual([1n, 50n, 51n]);
  });

  test('keeps the existing cogs ids when no production matches', () => {
    expect(
      computeSubcontractCogsMoveIds({
        currentCogsMoveIds: [1n, 2n],
        purchaseLineMoves: [
          {
            id: 10n,
            productId: 100n,
            productions: [{ finishedMoves: [{ id: 50n, productId: 200n }] }],
          },
        ],
      }),
    ).toEqual([1n, 2n]);
  });

  test('ignores purchase moves without a subcontract production', () => {
    expect(
      computeSubcontractCogsMoveIds({
        currentCogsMoveIds: [],
        purchaseLineMoves: [{ id: 10n, productId: 100n, productions: [] }],
      }),
    ).toEqual([]);
  });
});
