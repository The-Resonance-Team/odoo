import { describe, expect, test } from 'bun:test';

import {
  buildPickingActionOverrides,
  checkPickingTypeActive,
  classifyStockableLines,
  computeHideReservationMethod,
  computeReducedMoveQty,
  groupOrderLinesForMoves,
  hasStockReportsToPrint,
  isFullRefund,
  planOwnerAssignment,
  planRefundPicking,
  planReturnPickingLocation,
  preparePickingVals,
  prepareStockMoveVals,
  shouldSendConfirmationEmail,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_stock/models/stock_picking.py
// (pinned 67611077d3ee), lines cited per describe.

describe('_prepare_picking_vals (stock_picking.py:12-21)', () => {
  test('a picking is a direct draft from the type source to the destination', () => {
    expect(
      preparePickingVals({ partnerId: 8, pickingTypeId: 2, locationId: 5, locationDestId: 6 }),
    ).toEqual({
      partner_id: 8,
      user_id: false,
      picking_type_id: 2,
      move_type: 'direct',
      location_id: 5,
      location_dest_id: 6,
      state: 'draft',
    });
  });

  test('no partner is false', () => {
    expect(
      preparePickingVals({ partnerId: null, pickingTypeId: 2, locationId: 5, locationDestId: 6 })
        .partner_id,
    ).toBe(false);
  });
});

describe('_create_picking_from_pos_order_lines stockable split (stock_picking.py:24-33)', () => {
  test('consumables with quantity split into positive and negative lines', () => {
    const split = classifyStockableLines([
      { id: 1, productType: 'consu', qtyToMove: 2, qtyIsZero: false },
      { id: 2, productType: 'consu', qtyToMove: -1, qtyIsZero: false },
      { id: 3, productType: 'consu', qtyToMove: 0, qtyIsZero: true },
      { id: 4, productType: 'service', qtyToMove: 3, qtyIsZero: false },
    ]);
    expect(split).toEqual({ stockableIds: [1, 2], positiveIds: [1], negativeIds: [2] });
  });
});

describe('the refund branch (stock_picking.py:55-115)', () => {
  const line = (qty: number, refundedQty: number, rounding = 0.01) => ({
    qty,
    refundedQty,
    rounding,
  });

  test('a refund is full when every refundable line is fully refunded', () => {
    expect(isFullRefund([line(2, 2), line(1, 1)])).toBe(true);
    expect(isFullRefund([line(2, 1)])).toBe(false);
    expect(isFullRefund([])).toBe(true);
  });

  test('undelivered refunds cancel or reduce the picking, delivered ones return', () => {
    expect(
      planRefundPicking({ isFullRefund: true, hasPickingsToCancel: true, hasDonePickings: false }),
    ).toBe('cancel');
    expect(
      planRefundPicking({ isFullRefund: false, hasPickingsToCancel: true, hasDonePickings: false }),
    ).toBe('reduce');
    expect(
      planRefundPicking({ isFullRefund: true, hasPickingsToCancel: true, hasDonePickings: true }),
    ).toBe('return');
    expect(
      planRefundPicking({ isFullRefund: true, hasPickingsToCancel: false, hasDonePickings: false }),
    ).toBe('return');
  });

  test('a dedicated return type delivers to its destination, else the outgoing type goes back to its source', () => {
    expect(
      planReturnPickingLocation({
        returnPickingType: { id: 20, defaultLocationDestId: 30 },
        pickingType: { id: 10, defaultLocationSrcId: 40 },
      }),
    ).toEqual({ pickingTypeId: 20, locationId: 30 });
    expect(
      planReturnPickingLocation({
        returnPickingType: null,
        pickingType: { id: 10, defaultLocationSrcId: 40 },
      }),
    ).toEqual({ pickingTypeId: 10, locationId: 40 });
  });

  test('a reduced move keeps the remainder or cancels when it rounds to zero', () => {
    expect(computeReducedMoveQty({ moveQty: 5, cancelQty: 2, rounding: 0.01 })).toEqual({
      newQty: 3,
      action: 'update',
    });
    expect(computeReducedMoveQty({ moveQty: 2, cancelQty: 2, rounding: 0.01 })).toEqual({
      newQty: 0,
      action: 'cancel',
    });
    expect(computeReducedMoveQty({ moveQty: 1, cancelQty: 5, rounding: 0.01 })).toEqual({
      newQty: 0,
      action: 'cancel',
    });
  });
});

describe('_create_move_from_pos_order_lines grouping (stock_picking.py:130-144)', () => {
  test('lines group by product and sorted attribute values, first seen first', () => {
    expect(
      groupOrderLinesForMoves([
        { id: 1, productId: 5, attributeValueIds: [3, 2] },
        { id: 2, productId: 5, attributeValueIds: [2, 3] },
        { id: 3, productId: 5, attributeValueIds: [4] },
        { id: 4, productId: 6, attributeValueIds: [] },
      ]),
    ).toEqual([
      { productId: 5, attributeValueIds: [2, 3], lineIds: [1, 2] },
      { productId: 5, attributeValueIds: [4], lineIds: [3] },
      { productId: 6, attributeValueIds: [], lineIds: [4] },
    ]);
  });
});

describe('_prepare_stock_move_vals (stock_picking.py:117-128)', () => {
  test('demand is the absolute sum and no-variant values are kept', () => {
    expect(
      prepareStockMoveVals({
        firstLine: {
          productUomId: 7,
          productId: 5,
          attributeValues: [
            { id: 11, createVariant: 'no_variant' },
            { id: 12, createVariant: 'always' },
          ],
        },
        orderLines: [{ qtyToMove: 2 }, { qtyToMove: -5 }],
        pickingId: 1,
        pickingTypeId: 2,
        locationId: 3,
        locationDestId: 4,
        companyId: 8,
      }),
    ).toEqual({
      uom_id: 7,
      picking_id: 1,
      picking_type_id: 2,
      product_id: 5,
      product_uom_qty: 3,
      location_id: 3,
      location_dest_id: 4,
      company_id: 8,
      never_product_template_attribute_value_ids: [11],
    });
  });
});

describe('_link_owner_on_return_picking (stock_picking.py:146-157)', () => {
  test('a move line takes the owner of the matching returnable quantity', () => {
    const plan = planOwnerAssignment({
      moveLines: [{ productId: 5, ownerId: null, quantity: 3 }],
      returnable: [{ productId: 5, ownerId: 7, quantity: 2 }],
    });
    expect(plan.owners).toEqual([7]);
    expect(plan.remaining).toEqual([{ productId: 5, ownerId: 7, quantity: -1 }]);
  });

  test('an exhausted or ownerless quantity assigns nothing', () => {
    const plan = planOwnerAssignment({
      moveLines: [{ productId: 5, ownerId: null, quantity: 1 }],
      returnable: [
        { productId: 5, ownerId: 7, quantity: 0 },
        { productId: 5, ownerId: null, quantity: 4 },
        { productId: 6, ownerId: 9, quantity: 4 },
      ],
    });
    expect(plan.owners).toEqual([null]);
  });
});

describe('_send_confirmation_email (stock_picking.py:159-165)', () => {
  const base = {
    pickingTypeId: 2,
    warehousePosTypeId: 9,
    posSessionId: null as number | null,
    posOrderShippingDate: null as string | null,
  };

  test('ordinary pickings send the email', () => {
    expect(shouldSendConfirmationEmail(base)).toBe(true);
  });

  test('the PoS operation type never sends it', () => {
    expect(shouldSendConfirmationEmail({ ...base, pickingTypeId: 9 })).toBe(false);
  });

  test('counter sales from a session send nothing, shipped orders do', () => {
    expect(shouldSendConfirmationEmail({ ...base, posSessionId: 3 })).toBe(false);
    expect(
      shouldSendConfirmationEmail({ ...base, posSessionId: 3, posOrderShippingDate: '2026-12-17' }),
    ).toBe(true);
  });
});

describe('_compute_has_stock_reports_to_print (stock_picking.py:174-185)', () => {
  const none = {
    autoPrintDeliverySlip: false,
    autoPrintReturnSlip: false,
    autoPrintReceptionReport: false,
    autoPrintReceptionReportLabels: false,
    autoPrintProductLabels: false,
    autoPrintLotLabels: false,
    autoPrintPackages: false,
    autoPrintCmrReport: null as boolean | null,
  };

  test('no configured report means nothing to print', () => {
    expect(hasStockReportsToPrint(none)).toBe(false);
  });

  test('any single configured report counts, including the optional CMR one', () => {
    expect(hasStockReportsToPrint({ ...none, autoPrintPackages: true })).toBe(true);
    expect(hasStockReportsToPrint({ ...none, autoPrintCmrReport: true })).toBe(true);
  });
});

describe('picking type helpers (stock_picking.py:187-209)', () => {
  test('reservation method is always hidden on the PoS type', () => {
    expect(computeHideReservationMethod({ isPosPickingType: true, base: false })).toBe(true);
    expect(computeHideReservationMethod({ isPosPickingType: false, base: false })).toBe(false);
    expect(computeHideReservationMethod({ isPosPickingType: false, base: true })).toBe(true);
  });

  test('an active type or one with no PoS config can be archived', () => {
    expect(
      checkPickingTypeActive({
        active: true,
        pickingTypeName: 'PoS Orders',
        posConfigName: 'Shop',
      }),
    ).toBeNull();
    expect(
      checkPickingTypeActive({ active: false, pickingTypeName: 'PoS Orders', posConfigName: null }),
    ).toBeNull();
  });

  test('an archived type used by a PoS config is refused', () => {
    expect(
      checkPickingTypeActive({
        active: false,
        pickingTypeName: 'PoS Orders',
        posConfigName: 'Shop',
      }),
    ).toEqual({
      code: 'picking-type-used-by-pos',
      pickingTypeName: 'PoS Orders',
      posConfigName: 'Shop',
    });
  });

  test('the picking action overrides its name, context and domain', () => {
    expect(buildPickingActionOverrides({ pickingIds: [4, 5], displayName: 'Pickings' })).toEqual({
      display_name: 'Pickings',
      context: {},
      domain: [['id', 'in', [4, 5]]],
    });
  });
});
