import { describe, expect, test } from 'bun:test';

import {
  buildNewPickingValues,
  classifyMovesForLotAssignment,
  computeDescriptionPicking,
  findUomConversionIssues,
  lotLineQty,
  planProductionLots,
  prepareLinesDataDict,
  selectPickingOrder,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_stock/models/stock_move.py
// (pinned 67611077d3ee), lines cited per describe.

describe('_get_new_picking_values order selection (stock_move.py:8-15)', () => {
  const order = (id: number, isRefundOrNegative: boolean, state: string) => ({
    id,
    isRefundOrNegative,
    state,
    sessionId: id * 10,
  });

  test('a paid refund/negative order wins, otherwise the first order', () => {
    expect(selectPickingOrder([order(1, false, 'paid'), order(2, true, 'paid')])?.id).toBe(2);
    expect(selectPickingOrder([order(1, false, 'paid'), order(2, true, 'draft')])?.id).toBe(1);
    expect(selectPickingOrder([])).toBeNull();
  });

  test('the picking values carry the chosen session and order', () => {
    expect(
      buildNewPickingValues({ baseValues: { origin: 'X' }, order: { id: 2, sessionId: 20 } }),
    ).toEqual({
      origin: 'X',
      pos_session_id: 20,
      pos_order_id: 2,
    });
    expect(buildNewPickingValues({ baseValues: { origin: 'X' }, order: null })).toEqual({
      origin: 'X',
    });
  });
});

describe('_prepare_lines_data_dict (stock_move.py:21-26)', () => {
  test('order lines group by product in first-seen order', () => {
    const data = prepareLinesDataDict([
      { id: 1, productId: 5 },
      { id: 2, productId: 6 },
      { id: 3, productId: 5 },
    ]);
    expect([...data.keys()]).toEqual([5, 6]);
    expect(data.get(5)).toEqual([1, 3]);
    expect(data.get(6)).toEqual([2]);
  });
});

describe('_create_production_lots_for_pos_order (stock_move.py:28-61)', () => {
  test('existing lots are matched and removed from the missing set', () => {
    expect(
      planProductionLots({
        packLots: [
          { productId: 1, lotName: 'A' },
          { productId: 1, lotName: 'B' },
          { productId: 2, lotName: 'C' },
        ],
        lineProductIds: [1, 2],
        moveProductIds: [1],
        createMoveProductIds: [1],
        existingLots: [{ productId: 1, name: 'A' }],
        companyId: 9,
      }),
    ).toEqual({
      validLotKeys: [[1, 'A']],
      missingLotValues: [{ company_id: 9, product_id: 1, name: 'B' }],
    });
  });

  test('without a create-allowed move nothing is missing', () => {
    expect(
      planProductionLots({
        packLots: [{ productId: 1, lotName: 'B' }],
        lineProductIds: [1],
        moveProductIds: [1],
        createMoveProductIds: [],
        existingLots: [],
        companyId: 9,
      }),
    ).toEqual({ validLotKeys: [], missingLotValues: [] });
  });

  test('blank lot names and products without a move are ignored', () => {
    expect(
      planProductionLots({
        packLots: [
          { productId: 1, lotName: null },
          { productId: 2, lotName: 'C' },
        ],
        lineProductIds: [1, 2],
        moveProductIds: [1],
        createMoveProductIds: [1, 2],
        existingLots: [],
        companyId: 9,
      }),
    ).toEqual({ validLotKeys: [], missingLotValues: [] });
  });
});

describe('_add_mls_related_to_order move classification (stock_move.py:63-96)', () => {
  const move = (
    id: number,
    productId: number,
    tracking: string,
    useExistingLots = true,
    useCreateLots = true,
  ) => ({
    id,
    productId,
    tracking,
    useExistingLots,
    useCreateLots,
  });

  test('moves without a matching line, without lot tracking or without lot modes take a plain quantity', () => {
    expect(
      classifyMovesForLotAssignment(
        [
          move(1, 5, 'lot'), // tracked and matched: keeps move lines
          move(2, 6, 'lot'), // no order line for product 6
          move(3, 5, 'none'), // not tracked
          move(4, 5, 'serial', false, false), // no lot entry mode
        ],
        [5],
      ),
    ).toEqual([2, 3, 4]);
  });
});

describe('_add_mls_related_to_order UoM conversion issues (stock_move.py:81-94)', () => {
  const move = (
    convertedQty: number,
    overrides: Partial<{
      productUomQty: number;
      uomDiffers: boolean;
      uomName: string;
      productUomName: string;
    }> = {},
  ) => ({
    uomName: 'Box',
    productUomName: 'Unit',
    productUomQty: 1,
    uomDiffers: true,
    convertedQty,
    ...overrides,
  });

  test('only zero conversions with a quantity and differing units are issues', () => {
    expect(
      findUomConversionIssues([
        move(0),
        move(2),
        move(0, { productUomQty: 0 }),
        move(0, { uomDiffers: false }),
      ]),
    ).toEqual([['Box', 'Unit']]);
  });

  test('the same unit pair is reported once', () => {
    expect(findUomConversionIssues([move(0), move(0)])).toEqual([['Box', 'Unit']]);
  });
});

describe('_get_lot_line_qty (stock_move.py:158-159)', () => {
  test('serial numbers move one unit, lots the absolute line quantity', () => {
    expect(lotLineQty('serial', 3)).toBe(1);
    expect(lotLineQty('lot', 3)).toBe(3);
    expect(lotLineQty('lot', -3)).toBe(3);
  });
});

describe('_compute_description_picking (stock_move.py:162-193)', () => {
  const attribute = (displayName: string, createVariant: string, isCustom = false) => ({
    displayName,
    createVariant,
    isCustom,
  });
  const line = (
    id: number,
    attributeValues: ReturnType<typeof attribute>[],
    customAttributeValues: Array<{ displayName: string }> = [],
  ) => ({
    id,
    productMatches: true,
    attributeValues,
    customAttributeValues,
  });
  const base = {
    hasPosOrder: true,
    manualDescription: false,
    productDisplayName: 'Chair',
    moveDescriptionPicking: 'Chair',
    lines: [] as ReturnType<typeof line>[],
    seenLineIds: [] as number[],
  };

  test('no PoS order or a manual description leaves the move alone', () => {
    expect(
      computeDescriptionPicking({
        ...base,
        hasPosOrder: false,
        lines: [line(1, [attribute('Red', 'no_variant')])],
      }),
    ).toBeNull();
    expect(
      computeDescriptionPicking({
        ...base,
        manualDescription: true,
        lines: [line(1, [attribute('Red', 'no_variant')])],
      }),
    ).toBeNull();
  });

  test('no-variant values and custom values replace the product name', () => {
    expect(
      computeDescriptionPicking({
        ...base,
        lines: [
          line(
            1,
            [attribute('Red', 'no_variant'), attribute('Blue', 'always')],
            [{ displayName: 'Engraved' }],
          ),
        ],
      }),
    ).toEqual({ lineId: 1, description: 'Red\nEngraved' });
  });

  test('a line without such values, an already seen line or a changed description is skipped', () => {
    expect(
      computeDescriptionPicking({ ...base, lines: [line(1, [attribute('Red', 'always')])] }),
    ).toBeNull();
    expect(
      computeDescriptionPicking({
        ...base,
        seenLineIds: [1],
        lines: [line(1, [attribute('Red', 'no_variant')])],
      }),
    ).toBeNull();
    expect(
      computeDescriptionPicking({
        ...base,
        moveDescriptionPicking: 'Other',
        lines: [line(1, [attribute('Red', 'no_variant')])],
      }),
    ).toBeNull();
  });

  test('the first matching line wins', () => {
    expect(
      computeDescriptionPicking({
        ...base,
        lines: [
          line(1, [attribute('Red', 'no_variant')]),
          line(2, [attribute('Blue', 'no_variant')]),
        ],
      }),
    ).toEqual({ lineId: 1, description: 'Red' });
  });
});
