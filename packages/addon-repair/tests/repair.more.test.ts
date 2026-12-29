import { describe, expect, test } from 'bun:test';

import {
  REPAIR_SALEABLE_TRACKING_TYPES,
  REPAIR_SERVICE_TRACKING,
  buildRepairMtoRuleValues,
  buildRepairPickingTypeCreateValues,
  buildRepairPickingTypeUpdateValues,
  buildRepairSequenceValues,
  computeSaleOrderValues,
  guardCreateSaleOrder,
  isRepairConsumingMove,
  isRepairSaleableTrackingType,
  repairMoveShowDetailsContext,
  shouldAssignRepairMove,
  shouldSplitRepairMove,
} from '../index';

describe('sale order values and guards', () => {
  test('builds sale order values from repair (repair.py)', () => {
    expect(
      computeSaleOrderValues({
        companyId: 1n,
        partnerId: 2n,
        warehouseId: 3n,
        repairId: 4n,
        name: 'RO/0001',
      }),
    ).toEqual({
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
    expect(guardCreateSaleOrder([{ name: 'RO/3', saleOrderId: null, partnerId: 2n }])).toEqual({
      ok: true,
    });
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
    expect(repairMoveShowDetailsContext('recycle')).toEqual({
      show_quant: false,
      show_destination_location: true,
    });
    expect(repairMoveShowDetailsContext('add')).toEqual({});
  });
});

describe('warehouse repair values', () => {
  test('builds repair sequence values', () => {
    expect(
      buildRepairSequenceValues({ warehouseName: 'WH', warehouseCode: 'WH', companyId: 1n }),
    ).toEqual({
      name: 'WH Sequence repair',
      prefix: 'WH/RO/',
      padding: 5,
      company_id: 1n,
    });
  });

  test('builds repair picking type create values', () => {
    expect(
      buildRepairPickingTypeCreateValues({
        lotStockId: 10n,
        productionLocationId: 20n,
        scrapLocationId: 30n,
        nextSequence: 7,
        companyId: 1n,
      }),
    ).toEqual({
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
    expect(
      buildRepairMtoRuleValues({
        companyId: 1n,
        routeId: 2n,
        repairTypeDefaultLocationDestId: 3n,
        repairTypeDefaultLocationSrcId: 4n,
        repairTypeId: 5n,
        ruleName: 'WH: Stock -> Production (MTO)',
      }),
    ).toEqual({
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
