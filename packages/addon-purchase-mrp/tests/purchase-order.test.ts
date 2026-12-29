import { describe, expect, test } from 'bun:test';

import { countMrpProductions, selectMrpProductionIds } from '../index';

// Odoo 20 source: odoo-old/addons/purchase_mrp/models/purchase.py:10-54.
// Odoo case: test_purchase_mrp_flow.py test_mo_purchase_orders_mts_else_mto
// (:1449-1478).

const COMPONENT = 30n;
const OTHER = 31n;

describe('selectMrpProductionIds (purchase.py:23-33)', () => {
  test('production destinations of the order lines are selected', () => {
    expect(
      selectMrpProductionIds({
        orderLines: [{ productId: COMPONENT, state: 'purchase', destProductionIds: [5n] }],
        referenceProductions: [],
      }),
    ).toEqual([5n]);
  });

  test('an MTSO line reaches the production whose raw move uses its product', () => {
    expect(
      selectMrpProductionIds({
        orderLines: [{ productId: COMPONENT, state: 'purchase', destProductionIds: [] }],
        referenceProductions: [
          { id: 6n, moveRawProductIds: [OTHER, COMPONENT] },
          { id: 7n, moveRawProductIds: [OTHER] },
        ],
      }),
    ).toEqual([6n]);
  });

  test('a cancelled line does not make its product MTSO', () => {
    expect(
      selectMrpProductionIds({
        orderLines: [{ productId: COMPONENT, state: 'cancel', destProductionIds: [] }],
        referenceProductions: [{ id: 8n, moveRawProductIds: [COMPONENT] }],
      }),
    ).toEqual([]);
  });

  test('a line with a production destination is not MTSO', () => {
    expect(
      selectMrpProductionIds({
        orderLines: [{ productId: COMPONENT, state: 'purchase', destProductionIds: [5n] }],
        referenceProductions: [{ id: 8n, moveRawProductIds: [COMPONENT] }],
      }),
    ).toEqual([5n]);
  });
});

describe('countMrpProductions (purchase.py:19-21)', () => {
  test('counts the selected productions', () => {
    expect(countMrpProductions([1n, 2n, 3n])).toBe(3);
    expect(countMrpProductions([])).toBe(0);
  });
});
