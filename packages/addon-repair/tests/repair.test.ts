import { describe, expect, test } from 'bun:test';

import {
  MAP_REPAIR_LINE_TYPE_TO_MOVE_LOCATIONS_FROM_REPAIR,
  MAP_REPAIR_TO_PICKING_LOCATIONS,
  REPAIR_LINE_TYPES,
  REPAIR_OPERATION_CODE,
  REPAIR_PRIORITY_SELECTION,
  REPAIR_SEARCH_DATE_CATEGORIES,
  REPAIR_STATE_SELECTION,
  canCancelRepair,
  computeCanCreateExtraInvoice,
  computeCanCreateSaleOrInvoice,
  computePartsAvailability,
  computePickingTypeVisible,
  computeProductQtyFromPicking,
  computeReserveVisibility,
  computeValidateButtonStyle,
  getRepairLocationField,
  hasNegativeMoveQty,
  hasUncompleteMoves,
  isRepairEndAllowed,
  needsLotForRepairProduct,
  shouldPickMovesOnEnd,
} from '../index';

describe('repair constants/maps', () => {
  test('maps repair locations to picking type defaults (repair.py)', () => {
    expect(MAP_REPAIR_TO_PICKING_LOCATIONS).toEqual({
      location_id: 'default_location_src_id',
      location_dest_id: 'default_location_dest_id',
      parts_location_id: 'default_remove_location_dest_id',
      recycle_location_id: 'default_recycle_location_dest_id',
    });
    expect(getRepairLocationField('location_id')).toBe('default_location_src_id');
  });

  test('exposes selections and operation code', () => {
    expect(REPAIR_OPERATION_CODE).toBe('repair_operation');
    expect(REPAIR_STATE_SELECTION.map((s) => s[0])).toEqual([
      'draft',
      'confirmed',
      'done',
      'cancel',
    ]);
    expect(REPAIR_PRIORITY_SELECTION).toEqual([
      ['0', 'Normal'],
      ['1', 'Urgent'],
    ]);
    expect(REPAIR_SEARCH_DATE_CATEGORIES).toContain('today');
    expect(REPAIR_LINE_TYPES).toEqual(['add', 'remove', 'recycle']);
  });

  test('maps repair line types to move location fields (stock_move.py)', () => {
    expect(MAP_REPAIR_LINE_TYPE_TO_MOVE_LOCATIONS_FROM_REPAIR.add).toEqual({
      location_id: 'location_id',
      location_dest_id: 'location_dest_id',
    });
    expect(MAP_REPAIR_LINE_TYPE_TO_MOVE_LOCATIONS_FROM_REPAIR.remove).toEqual({
      location_id: 'location_dest_id',
      location_dest_id: 'parts_location_id',
    });
    expect(MAP_REPAIR_LINE_TYPE_TO_MOVE_LOCATIONS_FROM_REPAIR.recycle).toEqual({
      location_id: 'location_dest_id',
      location_dest_id: 'recycle_location_id',
    });
  });
});

describe('repair order sale/invoice creation decisions', () => {
  const base = {
    partnerId: 1n,
    saleOrderId: null,
    state: 'confirmed' as const,
    invoiceStates: [] as string[],
    moves: [{ invoiceLineCount: 0, quantity: 1, productUomQty: 1 }],
    serviceLineInvoiceLineCount: [0],
  };

  test('can create sale or invoice only with partner, no invoices/so, not cancelled', () => {
    expect(computeCanCreateSaleOrInvoice(base)).toBe(true);
    expect(computeCanCreateSaleOrInvoice({ ...base, partnerId: null })).toBe(false);
    expect(computeCanCreateSaleOrInvoice({ ...base, invoiceStates: ['draft'] })).toBe(false);
    expect(computeCanCreateSaleOrInvoice({ ...base, saleOrderId: 2n })).toBe(false);
    expect(computeCanCreateSaleOrInvoice({ ...base, state: 'cancel' })).toBe(false);
  });

  test('can create extra invoice only when posted, no SO, and missing line', () => {
    expect(computeCanCreateExtraInvoice({ ...base, invoiceStates: ['posted'] })).toBe(true);
    expect(
      computeCanCreateExtraInvoice({
        ...base,
        invoiceStates: ['posted'],
        moves: [{ ...base.moves[0], invoiceLineCount: 1 }],
        serviceLineInvoiceLineCount: [1],
      }),
    ).toBe(false);
    expect(computeCanCreateExtraInvoice({ ...base, invoiceStates: ['draft'] })).toBe(false);
    expect(
      computeCanCreateExtraInvoice({ ...base, invoiceStates: ['posted'], saleOrderId: 2n }),
    ).toBe(false);
  });
});

describe('repair order state guards', () => {
  test('validate button style follows state (repair.py)', () => {
    expect(computeValidateButtonStyle('draft')).toBe('invisible');
    expect(computeValidateButtonStyle('done')).toBe('invisible');
    expect(computeValidateButtonStyle('cancel')).toBe('invisible');
    expect(computeValidateButtonStyle('confirmed')).toBe('primary');
  });

  test('negative qty guard rejects any negative move qty', () => {
    expect(hasNegativeMoveQty([1, 0, 2])).toBe(false);
    expect(hasNegativeMoveQty([1, -1])).toBe(true);
  });

  test('cannot cancel done repair; end requires confirmed', () => {
    expect(canCancelRepair('done')).toBe(false);
    expect(canCancelRepair('confirmed')).toBe(true);
    expect(isRepairEndAllowed('confirmed')).toBe(true);
    expect(isRepairEndAllowed('draft')).toBe(false);
  });

  test('uncomplete moves when quantity < product_uom_qty', () => {
    expect(hasUncompleteMoves([{ invoiceLineCount: 0, quantity: 1, productUomQty: 2 }])).toBe(true);
    expect(hasUncompleteMoves([{ invoiceLineCount: 0, quantity: 2, productUomQty: 2 }])).toBe(
      false,
    );
  });

  test('reserve visibility reflects confirmed state and move lines/availability', () => {
    expect(
      computeReserveVisibility({
        state: 'confirmed',
        moves: [
          {
            invoiceLineCount: 0,
            quantity: 0,
            productUomQty: 1,
            hasMoveLineQuantity: true,
            picked: false,
            state: 'confirmed',
          },
        ],
      }),
    ).toEqual({ unreserveVisible: true, reserveVisible: true });
    expect(
      computeReserveVisibility({
        state: 'draft',
        moves: [
          {
            invoiceLineCount: 0,
            quantity: 0,
            productUomQty: 1,
            hasMoveLineQuantity: true,
            picked: false,
            state: 'confirmed',
          },
        ],
      }),
    ).toEqual({ unreserveVisible: false, reserveVisible: false });
  });

  test('end picks moves only when all are unpicked', () => {
    expect(shouldPickMovesOnEnd([false, false])).toBe(true);
    expect(shouldPickMovesOnEnd([false, true])).toBe(false);
    expect(shouldPickMovesOnEnd([])).toBe(false);
  });

  test('serial/lot repair product requires lot', () => {
    expect(needsLotForRepairProduct({ tracking: 'serial', lotId: null })).toBe(true);
    expect(needsLotForRepairProduct({ tracking: 'lot', lotId: null })).toBe(true);
    expect(needsLotForRepairProduct({ tracking: 'none', lotId: null })).toBe(false);
    expect(needsLotForRepairProduct({ tracking: 'serial', lotId: 1n })).toBe(false);
  });
});

describe('repair order availability and qty', () => {
  test('parts availability is late when forecast is short', () => {
    const r = computePartsAvailability({
      state: 'confirmed',
      scheduleDate: '2026-01-10',
      moves: [{ forecastAvailability: 1, productQty: 2, forecastExpectedDate: '2026-01-09' }],
    });
    expect(r.partsAvailabilityState).toBe('late');
    expect(r.isPartsLate).toBe(true);
  });

  test('parts availability is expected/late from forecast date vs schedule', () => {
    expect(
      computePartsAvailability({
        state: 'confirmed',
        scheduleDate: '2026-01-10',
        moves: [{ forecastAvailability: 2, productQty: 2, forecastExpectedDate: '2026-01-09' }],
      }).partsAvailabilityState,
    ).toBe('expected');
    expect(
      computePartsAvailability({
        state: 'confirmed',
        scheduleDate: '2026-01-10',
        moves: [{ forecastAvailability: 2, productQty: 2, forecastExpectedDate: '2026-01-11' }],
      }).partsAvailabilityState,
    ).toBe('late');
  });

  test('forecast date without schedule keeps available state (repair.py)', () => {
    const r = computePartsAvailability({
      state: 'confirmed',
      scheduleDate: null,
      moves: [{ forecastAvailability: 2, productQty: 2, forecastExpectedDate: '2026-01-11' }],
    });
    expect(r.partsAvailabilityState).toBe('available');
    expect(r.isPartsAvailable).toBe(true);
  });

  test('non-confirmed repairs have no parts availability', () => {
    expect(
      computePartsAvailability({ state: 'draft', scheduleDate: null, moves: [] })
        .partsAvailabilityState,
    ).toBeNull();
  });

  test('product qty defaults from picking logic', () => {
    expect(
      computeProductQtyFromPicking({
        hasPicking: false,
        tracking: null,
        lotId: null,
        lotMoveLineQty: 0,
        productMoveQty: 0,
      }),
    ).toBe(1.0);
    expect(
      computeProductQtyFromPicking({
        hasPicking: true,
        tracking: 'lot',
        lotId: 1n,
        lotMoveLineQty: 3,
        productMoveQty: 5,
      }),
    ).toBe(3);
    expect(
      computeProductQtyFromPicking({
        hasPicking: true,
        tracking: 'none',
        lotId: null,
        lotMoveLineQty: 3,
        productMoveQty: 5,
      }),
    ).toBe(5);
  });

  test('picking type visible when company has more than one repair type', () => {
    expect(computePickingTypeVisible(2)).toBe(true);
    expect(computePickingTypeVisible(1)).toBe(false);
  });
});
