import { describe, expect, test } from 'bun:test';

import { MULTIPLE_PURCHASE_LINES_ERROR, planGridApplication } from '../index';

import type {
  GridApplicationInput,
  GridAttributeValue,
  GridCellChange,
  GridOrderLine,
  GridPayload,
} from '../index';

// Odoo source: odoo-old/addons/purchase_product_matrix/models/purchase.py:34-113.

const attribute = (
  id: number,
  createVariant: GridAttributeValue['createVariant'],
): GridAttributeValue => ({ id, createVariant });

const ALWAYS = attribute(1, 'always');
const DYNAMIC = attribute(2, 'dynamic');
const NO_VARIANT = attribute(4, 'no_variant');

const payload = (
  changes: readonly GridCellChange[],
  sequence: number | null = null,
): GridPayload => ({ productTemplateId: 1, changes, sequence });

const line = (
  id: number,
  productId: number,
  productQty: number,
  noVariantAttributeValueIds: readonly number[] = [],
): GridOrderLine => ({ id, productId, productQty, noVariantAttributeValueIds });

function input(overrides: Partial<GridApplicationInput> = {}): GridApplicationInput {
  return {
    payload: payload([]),
    state: 'draft',
    orderLines: [],
    defaultLineValues: {},
    resolveCell: (ptavIds) => ({
      productId: 7,
      combination: ptavIds.map((id) => (id === 4 ? NO_VARIANT : ALWAYS)),
    }),
    ...overrides,
  };
}

describe('planGridApplication (_apply_grid, purchase.py:34-113)', () => {
  test('a new product creates a line with defaults, the grid sequence and Odoo field names', () => {
    const plan = planGridApplication(
      input({
        payload: payload([{ qty: 3, ptavIds: [1, 4] }], 9),
        defaultLineValues: { product_uom: 5, sequence: 1, product_qty: 99 },
      }),
    );
    expect(plan).toEqual({
      actions: [
        {
          type: 'createLine',
          values: {
            product_uom: 5,
            sequence: 9,
            product_id: 7,
            product_qty: 3,
            product_no_variant_attribute_value_ids: [4],
          },
        },
      ],
      changedProductIds: [7],
      error: null,
    });
  });

  test('the default values are computed once and reused by every new line', () => {
    const plan = planGridApplication(
      input({
        payload: payload([
          { qty: 1, ptavIds: [1] },
          { qty: 2, ptavIds: [2] },
        ]),
        defaultLineValues: { product_uom: 5, sequence: 1 },
        resolveCell: (ptavIds) => ({ productId: ptavIds[0] ?? 0, combination: [ALWAYS] }),
      }),
    );
    expect(plan.actions).toEqual([
      {
        type: 'createLine',
        values: {
          product_uom: 5,
          sequence: 1,
          product_id: 1,
          product_qty: 1,
          product_no_variant_attribute_value_ids: [],
        },
      },
      {
        type: 'createLine',
        values: {
          product_uom: 5,
          sequence: 1,
          product_id: 2,
          product_qty: 2,
          product_no_variant_attribute_value_ids: [],
        },
      },
    ]);
  });

  test('an existing line takes the new quantity', () => {
    const plan = planGridApplication(
      input({
        payload: payload([{ qty: 5, ptavIds: [1] }]),
        orderLines: [line(11, 7, 2)],
      }),
    );
    expect(plan.actions).toEqual([{ type: 'setQuantity', lineId: 11, qty: 5 }]);
    expect(plan.changedProductIds).toEqual([7]);
  });

  test('a fractional quantity is kept', () => {
    const plan = planGridApplication(
      input({
        payload: payload([{ qty: 8.2, ptavIds: [1] }]),
        orderLines: [line(11, 7, 4)],
      }),
    );
    expect(plan.actions).toEqual([{ type: 'setQuantity', lineId: 11, qty: 8.2 }]);
  });

  test('no quantity difference is no action', () => {
    const plan = planGridApplication(
      input({
        payload: payload([{ qty: 5, ptavIds: [1] }]),
        orderLines: [line(11, 7, 2), line(12, 7, 3)],
      }),
    );
    expect(plan).toEqual({ actions: [], changedProductIds: [], error: null });
  });

  test('a zero quantity removes the lines on a draft or sent order', () => {
    for (const state of ['draft', 'sent']) {
      const plan = planGridApplication(
        input({
          payload: payload([{ qty: 0, ptavIds: [1] }]),
          state,
          orderLines: [line(11, 7, 2), line(12, 7, 3)],
        }),
      );
      expect(plan.actions).toEqual([{ type: 'removeLines', lineIds: [11, 12] }]);
    }
  });

  test('a zero quantity zeroes the lines once the order is confirmed', () => {
    const plan = planGridApplication(
      input({
        payload: payload([{ qty: 0, ptavIds: [1] }]),
        state: 'purchase',
        orderLines: [line(11, 7, 2), line(12, 7, 3)],
      }),
    );
    expect(plan.actions).toEqual([{ type: 'zeroLines', lineIds: [11, 12] }]);
  });

  test('a zero quantity with no line creates nothing', () => {
    const plan = planGridApplication(input({ payload: payload([{ qty: 0, ptavIds: [1] }]) }));
    expect(plan).toEqual({ actions: [], changedProductIds: [], error: null });
  });

  test('changing a product present in several lines is an error, earlier actions stay', () => {
    const plan = planGridApplication(
      input({
        payload: payload([
          { qty: 3, ptavIds: [1] },
          { qty: 4, ptavIds: [2] },
        ]),
        orderLines: [line(11, 7, 1), line(21, 8, 1), line(22, 8, 1)],
        resolveCell: (ptavIds) => ({
          productId: ptavIds[0] === 1 ? 7 : 8,
          combination: [ALWAYS],
        }),
      }),
    );
    expect(plan.error).toBe(MULTIPLE_PURCHASE_LINES_ERROR);
    expect(plan.actions).toEqual([{ type: 'setQuantity', lineId: 11, qty: 3 }]);
    expect(plan.changedProductIds).toEqual([7, 8]);
  });

  test('lines match on the no-variant attribute values too', () => {
    const plan = planGridApplication(
      input({
        payload: payload([{ qty: 3, ptavIds: [1, 4] }]),
        orderLines: [line(11, 7, 1, [4]), line(12, 7, 2, [])],
      }),
    );
    expect(plan.actions).toEqual([{ type: 'setQuantity', lineId: 11, qty: 3 }]);
  });

  test('the no-variant ids compare as sets, not in recordset order', () => {
    const plan = planGridApplication(
      input({
        payload: payload([{ qty: 2, ptavIds: [1, 4] }]),
        orderLines: [line(11, 7, 1, [5, 4])],
        resolveCell: () => ({
          productId: 7,
          combination: [NO_VARIANT, attribute(5, 'no_variant')],
        }),
      }),
    );
    expect(plan.actions).toEqual([{ type: 'setQuantity', lineId: 11, qty: 2 }]);
  });

  test('the old quantity uses CPython 3.12 compensated sum', () => {
    const plan = planGridApplication(
      input({
        payload: payload([{ qty: 1, ptavIds: [1] }]),
        orderLines: [line(11, 7, 1e16), line(12, 7, 1), line(13, 7, -1e16)],
      }),
    );
    // Naive summation gives 0 and would then hit the multiple-lines error.
    expect(plan).toEqual({ actions: [], changedProductIds: [], error: null });
  });

  test('changed product ids are distinct and sorted, one per changed cell', () => {
    const plan = planGridApplication(
      input({
        payload: payload([
          { qty: 1, ptavIds: [9] },
          { qty: 1, ptavIds: [7] },
          { qty: 1, ptavIds: [9] },
        ]),
        resolveCell: (ptavIds) => ({ productId: ptavIds[0] ?? 0, combination: [ALWAYS] }),
      }),
    );
    expect(plan.changedProductIds).toEqual([7, 9]);
    expect(plan.actions).toHaveLength(3);
  });

  test('only the combination values of a no_variant attribute are excluded from the variant', () => {
    const plan = planGridApplication(
      input({
        payload: payload([{ qty: 1, ptavIds: [1, 2, 4] }]),
        resolveCell: () => ({
          productId: 7,
          combination: [ALWAYS, DYNAMIC, NO_VARIANT],
        }),
      }),
    );
    expect(plan.actions[0]).toEqual({
      type: 'createLine',
      values: {
        product_id: 7,
        product_qty: 1,
        product_no_variant_attribute_value_ids: [4],
      },
    });
  });
});
