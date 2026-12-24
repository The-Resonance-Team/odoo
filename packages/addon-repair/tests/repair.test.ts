import { describe, expect, test } from 'bun:test';

import {
  MAP_REPAIR_LINE_TYPE_TO_MOVE_LOCATIONS_FROM_REPAIR,
  MAP_REPAIR_TO_PICKING_LOCATIONS,
  REPAIR_LINE_TYPES,
  REPAIR_OPERATION_CODE,
  REPAIR_PRIORITY_SELECTION,
  REPAIR_SALEABLE_TRACKING_TYPES,
  REPAIR_SEARCH_DATE_CATEGORIES,
  REPAIR_SERVICE_TRACKING,
  REPAIR_STATE_SELECTION,
  buildRepairMtoRuleValues,
  buildRepairPickingTypeCreateValues,
  buildRepairPickingTypeUpdateValues,
  buildRepairSequenceValues,
  canCancelRepair,
  computeCanCreateExtraInvoice,
  computeCanCreateSaleOrInvoice,
  computePartsAvailability,
  computePickingTypeVisible,
  computeProductQtyFromPicking,
  computeReserveVisibility,
  computeSaleOrderValues,
  computeValidateButtonStyle,
  getRepairLocationField,
  guardCreateSaleOrder,
  hasNegativeMoveQty,
  hasUncompleteMoves,
  isRepairConsumingMove,
  isRepairEndAllowed,
  isRepairSaleableTrackingType,
  needsLotForRepairProduct,
  repairMoveShowDetailsContext,
  shouldAssignRepairMove,
  shouldPickMovesOnEnd,
  shouldSplitRepairMove,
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
    expect(REPAIR_STATE_SELECTION.map((s) => s[0])).toEqual(['draft', 'confirmed', 'done', 'cancel']);
    expect(REPAIR_PRIORITY_SELECTION).toEqual([['0', 'Normal'], ['1', 'Urgent']]);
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
    expect(computeCanCreateExtraInvoice({ ...base, invoiceStates: ['posted'], moves: [{ ...base.moves[0], invoiceLineCount: 1 }], serviceLineInvoiceLineCount: [1] })).toBe(false);
    expect(computeCanCreateExtraInvoice({ ...base, invoiceStates: ['draft'] })).toBe(false);
    expect(computeCanCreateExtraInvoice({ ...base, invoiceStates: ['posted'], saleOrderId: 2n })).toBe(false);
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
    expect(hasUncompleteMoves([{ invoiceLineCount: 0, quantity: 2, productUomQty: 2 }])).toBe(false);
  });

  test('reserve visibility reflects confirmed state and move lines/availability', () => {
    expect(computeReserveVisibility({
      state: 'confirmed',
      moves: [{ invoiceLineCount: 0, quantity: 0, productUomQty: 1, hasMoveLineQuantity: true, picked: false, state: 'confirmed' }],
    })).toEqual({ unreserveVisible: true, reserveVisible: true });
    expect(computeReserveVisibility({
      state: 'draft',
      moves: [{ invoiceLineCount: 0, quantity: 0, productUomQty: 1, hasMoveLineQuantity: true, picked: false, state: 'confirmed' }],
    })).toEqual({ unreserveVisible: false, reserveVisible: false });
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
    expect(computePartsAvailability({
      state: 'confirmed',
      scheduleDate: '2026-01-10',
      moves: [{ forecastAvailability: 2, productQty: 2, forecastExpectedDate: '2026-01-09' }],
    }).partsAvailabilityState).toBe('expected');
    expect(computePartsAvailability({
      state: 'confirmed',
      scheduleDate: '2026-01-10',
      moves: [{ forecastAvailability: 2, productQty: 2, forecastExpectedDate: '2026-01-11' }],
    }).partsAvailabilityState).toBe('late');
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
    expect(computePartsAvailability({ state: 'draft', scheduleDate: null, moves: [] }).partsAvailabilityState).toBeNull();
  });

  test('product qty defaults from picking logic', () => {
    expect(computeProductQtyFromPicking({ hasPicking: false, tracking: null, lotId: null, lotMoveLineQty: 0, productMoveQty: 0 })).toBe(1.0);
    expect(computeProductQtyFromPicking({ hasPicking: true, tracking: 'lot', lotId: 1n, lotMoveLineQty: 3, productMoveQty: 5 })).toBe(3);
    expect(computeProductQtyFromPicking({ hasPicking: true, tracking: 'none', lotId: null, lotMoveLineQty: 3, productMoveQty: 5 })).toBe(5);
  });

  test('picking type visible when company has more than one repair type', () => {
    expect(computePickingTypeVisible(2)).toBe(true);
    expect(computePickingTypeVisible(1)).toBe(false);
  });
});

describe('sale order values and guards', () => {
  test('builds sale order values from repair (repair.py)', () => {
    expect(computeSaleOrderValues({
      companyId: 1n,
      partnerId: 2n,
      warehouseId: 3n,
      repairId: 4n,
      name: 'RO/0001',
    })).toEqual({
      company_id: 1n,
      partner_id: 2n,
      warehouse_id: 3n,
      repair_order_ids: ['link', 4n],
      origin: 'RO/0001',
    });
  });

  test('guards sale order creation for linked or missing partner repairs', () => {
    expect(guardCreateSaleOrder([{ name: 'RO/1', saleOrderId: 9n, partnerId: 2n }])).toEqual({
      ok: false,
      code: 'already_linked',
      names: ['RO/1'],
    });
    expect(guardCreateSaleOrder([{ name: 'RO/2', saleOrderId: null, partnerId: null }])).toEqual({
      ok: false,
      code: 'missing_partner',
      names: ['RO/2'],
    });
    expect(guardCreateSaleOrder([{ name: 'RO/3', saleOrderId: null, partnerId: 2n }])).toEqual({ ok: true });
  });
});

describe('stock move repair decisions', () => {
  test('repair add move is consuming', () => {
    expect(isRepairConsumingMove({ hasRepairId: true, repairLineType: 'add' })).toBe(true);
    expect(isRepairConsumingMove({ hasRepairId: true, repairLineType: 'remove' })).toBe(false);
    expect(isRepairConsumingMove({ hasRepairId: false, repairLineType: 'add' })).toBe(false);
  });

  test('repair moves are not auto-assigned and do not split', () => {
    expect(shouldAssignRepairMove(true)).toBe(false);
    expect(shouldAssignRepairMove(false)).toBe(true);
    expect(shouldSplitRepairMove(true)).toBe(false);
    expect(shouldSplitRepairMove(false)).toBe(true);
  });

  test('recycle move show-details context hides quant', () => {
    expect(repairMoveShowDetailsContext('recycle')).toEqual({ show_quant: false, show_destination_location: true });
    expect(repairMoveShowDetailsContext('add')).toEqual({});
  });
});

describe('warehouse repair values', () => {
  test('builds repair sequence values', () => {
    expect(buildRepairSequenceValues({ warehouseName: 'WH', warehouseCode: 'WH', companyId: 1n })).toEqual({
      name: 'WH Sequence repair',
      prefix: 'WH/RO/',
      padding: 5,
      company_id: 1n,
    });
  });

  test('builds repair picking type create values', () => {
    expect(buildRepairPickingTypeCreateValues({
      lotStockId: 10n,
      productionLocationId: 20n,
      scrapLocationId: 30n,
      nextSequence: 7,
      companyId: 1n,
    })).toEqual({
      name: 'Repairs',
      code: 'repair_operation',
      default_location_src_id: 10n,
      default_location_dest_id: 20n,
      default_remove_location_dest_id: 30n,
      default_recycle_location_dest_id: 10n,
      sequence: 8,
      company_id: 1n,
      use_create_lots: true,
      use_existing_lots: true,
    });
  });

  test('builds repair picking type update values', () => {
    expect(buildRepairPickingTypeUpdateValues({ active: true, warehouseCode: 'My WH' })).toEqual({
      active: true,
      barcode: 'MYWHRO',
    });
  });

  test('builds repair MTO rule values', () => {
    expect(buildRepairMtoRuleValues({
      companyId: 1n,
      routeId: 2n,
      repairTypeDefaultLocationDestId: 3n,
      repairTypeDefaultLocationSrcId: 4n,
      repairTypeId: 5n,
      ruleName: 'WH: Stock -> Production (MTO)',
    })).toEqual({
      depends: ['repair_type_id'],
      create_values: {
        procure_method: 'make_to_order',
        company_id: 1n,
        action: 'pull',
        auto: 'manual',
        route_id: 2n,
        location_dest_id: 3n,
        location_src_id: 4n,
        picking_type_id: 5n,
      },
      update_values: {
        name: 'WH: Stock -> Production (MTO)',
        active: true,
      },
    });
  });
});

describe('product repair tracking', () => {
  test('repair is a saleable service tracking type', () => {
    expect(REPAIR_SERVICE_TRACKING).toBe('repair');
    expect(REPAIR_SALEABLE_TRACKING_TYPES).toEqual(['repair']);
    expect(isRepairSaleableTrackingType('repair')).toBe(true);
    expect(isRepairSaleableTrackingType('task_global_project')).toBe(false);
  });
});
