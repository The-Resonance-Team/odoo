// Odoo 20 source: odoo-old/addons/purchase_requisition/models/product.py:14-22.
import { describe, expect, test } from 'bun:test';

import { filterSellersForRequisition } from '../index';

const sellers = [
  { id: 1, purchaseRequisitionId: null },
  { id: 2, purchaseRequisitionId: 5 },
  { id: 3, purchaseRequisitionId: 6 },
];

describe('filterSellersForRequisition (_prepare_sellers)', () => {
  test('without an order context every seller is kept', () => {
    expect(filterSellersForRequisition(sellers, undefined)).toEqual(sellers);
  });

  test('an order requisition keeps its sellers and the agreement-free ones', () => {
    expect(filterSellersForRequisition(sellers, 5)).toEqual([
      { id: 1, purchaseRequisitionId: null },
      { id: 2, purchaseRequisitionId: 5 },
    ]);
  });

  test('an empty order requisition keeps only the agreement-free sellers', () => {
    expect(filterSellersForRequisition(sellers, null)).toEqual([
      { id: 1, purchaseRequisitionId: null },
    ]);
  });

  test('an empty seller list stays empty', () => {
    expect(filterSellersForRequisition([], 5)).toEqual([]);
  });
});
