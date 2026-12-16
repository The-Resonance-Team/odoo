// Odoo 20 source: odoo-old/addons/purchase_stock/models/stock_move.py
// (:126-184). The cases are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import {
  findPurchaseLineAndPartner,
  getSourceDocument,
  isPurchaseReturn,
  selectPurchaseLinesForDate,
  selectUpstreamDocuments,
} from '../index';

describe('selectUpstreamDocuments (_get_upstream_documents_and_responsibles, stock_move.py:126-133)', () => {
  test('created lines come first, cancelled excluded', () => {
    expect(
      selectUpstreamDocuments({
        createdPurchaseLines: [
          { orderId: 1n, userId: 5n, state: 'purchase' },
          { orderId: 2n, userId: 6n, state: 'cancel' },
        ],
        purchaseLine: { orderId: 3n, userId: 7n, state: 'purchase' },
        includeDraftDocuments: false,
      }),
    ).toEqual([{ documentId: 1n, responsibleId: 5n }]);
  });

  test('a non-cancelled purchase line comes next', () => {
    expect(
      selectUpstreamDocuments({
        createdPurchaseLines: [],
        purchaseLine: { orderId: 3n, userId: 7n, state: 'purchase' },
        includeDraftDocuments: false,
      }),
    ).toEqual([{ documentId: 3n, responsibleId: 7n }]);
  });

  test('draft lines only count when asked, else the generic behavior applies', () => {
    const draft = { orderId: 3n, userId: 7n, state: 'draft' };
    expect(
      selectUpstreamDocuments({
        createdPurchaseLines: [draft],
        purchaseLine: null,
        includeDraftDocuments: true,
      }),
    ).toEqual([{ documentId: 3n, responsibleId: 7n }]);
    expect(
      selectUpstreamDocuments({
        createdPurchaseLines: [draft],
        purchaseLine: null,
        includeDraftDocuments: false,
      }),
    ).toBeNull();
    expect(
      selectUpstreamDocuments({
        createdPurchaseLines: [],
        purchaseLine: { ...draft, state: 'cancel' },
        includeDraftDocuments: true,
      }),
    ).toBeNull();
  });
});

describe('getSourceDocument (_get_source_document, stock_move.py:149-151)', () => {
  test('the purchase order wins over the generic document', () => {
    expect(getSourceDocument({ purchaseLineOrderId: 1n, currentSourceDocumentId: 2n })).toBe(1n);
    expect(getSourceDocument({ purchaseLineOrderId: null, currentSourceDocumentId: 2n })).toBe(2n);
  });
});

describe('isPurchaseReturn (_is_purchase_return, stock_move.py:153-159)', () => {
  test('a move to a supplier is a return', () => {
    expect(
      isPurchaseReturn({
        locationDestUsage: 'supplier',
        hasOriginReturnedMove: false,
        destinationIsInterCompanyLocation: false,
        originLocationUsage: null,
      }),
    ).toBe(true);
  });

  test('a return to the inter-company location or from a supplier is a return', () => {
    expect(
      isPurchaseReturn({
        locationDestUsage: 'internal',
        hasOriginReturnedMove: true,
        destinationIsInterCompanyLocation: true,
        originLocationUsage: 'internal',
      }),
    ).toBe(true);
    expect(
      isPurchaseReturn({
        locationDestUsage: 'internal',
        hasOriginReturnedMove: true,
        destinationIsInterCompanyLocation: false,
        originLocationUsage: 'supplier',
      }),
    ).toBe(true);
  });

  test('a plain move is not a return', () => {
    expect(
      isPurchaseReturn({
        locationDestUsage: 'internal',
        hasOriginReturnedMove: false,
        destinationIsInterCompanyLocation: true,
        originLocationUsage: 'supplier',
      }),
    ).toBe(false);
  });
});

describe('findPurchaseLineAndPartner (_get_purchase_line_and_partner_from_chain, stock_move.py:161-172)', () => {
  const chain = (overrides: Partial<Parameters<typeof findPurchaseLineAndPartner>[0]> = {}) => ({
    startMoveId: 1n,
    moveOrigIdsByMoveId: new Map<bigint, readonly bigint[]>([
      [1n, [2n, 3n]],
      [2n, [4n]],
      [3n, [5n]],
    ]),
    purchaseLineIdByMoveId: new Map<bigint, bigint | null>([
      [1n, null],
      [2n, null],
      [3n, null],
      [4n, null],
      [5n, 50n],
    ]),
    pickingPartnerIdByMoveId: new Map<bigint, bigint | null>([[5n, 9n]]),
    ...overrides,
  });

  test('breadth first finds the line and the picking partner', () => {
    expect(findPurchaseLineAndPartner(chain())).toEqual({ purchaseLineId: 50n, partnerId: 9n });
  });

  test('a closer line on another branch wins', () => {
    expect(
      findPurchaseLineAndPartner(
        chain({
          purchaseLineIdByMoveId: new Map([
            [1n, null],
            [2n, null],
            [3n, 30n],
            [4n, 40n],
            [5n, 50n],
          ]),
        }),
      ),
    ).toEqual({ purchaseLineId: 30n, partnerId: null });
  });

  test('no line in the chain is null', () => {
    expect(
      findPurchaseLineAndPartner(chain({ purchaseLineIdByMoveId: new Map([[1n, null]]) })),
    ).toBeNull();
  });

  test('cycles terminate', () => {
    expect(
      findPurchaseLineAndPartner(
        chain({
          moveOrigIdsByMoveId: new Map([
            [1n, [2n]],
            [2n, [1n]],
          ]),
        }),
      ),
    ).toBeNull();
  });
});

describe('selectPurchaseLinesForDate (_set_date_planned, stock_move.py:174-184)', () => {
  test('incoming open moves set each line once', () => {
    expect(
      selectPurchaseLinesForDate({
        moves: [
          { moveId: 1n, pickingTypeCode: 'incoming', pickingState: 'assigned', purchaseLineId: 5n },
          { moveId: 2n, pickingTypeCode: 'incoming', pickingState: 'assigned', purchaseLineId: 5n },
          { moveId: 3n, pickingTypeCode: 'incoming', pickingState: 'assigned', purchaseLineId: 6n },
        ],
        alreadySetIds: new Set([6n]),
      }),
    ).toEqual({ purchaseLineIds: [5n], alreadySetIds: new Set([6n, 5n]) });
  });

  test('non-incoming, done or cancelled moves are skipped', () => {
    expect(
      selectPurchaseLinesForDate({
        moves: [
          { moveId: 1n, pickingTypeCode: 'internal', pickingState: 'assigned', purchaseLineId: 5n },
          { moveId: 2n, pickingTypeCode: 'incoming', pickingState: 'done', purchaseLineId: 6n },
          { moveId: 3n, pickingTypeCode: 'incoming', pickingState: 'cancel', purchaseLineId: 7n },
        ],
        alreadySetIds: new Set(),
      }),
    ).toEqual({ purchaseLineIds: [], alreadySetIds: new Set() });
  });
});
