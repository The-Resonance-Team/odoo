import { describe, expect, test } from 'bun:test';

import {
  getSubcontractGlobalRules,
  getSubcontractPickingTypeCreateValues,
  getSubcontractPickingTypeUpdateValues,
  getSubcontractRouteValues,
  getSubcontractRouting,
  getSubcontractSequenceValues,
  isGlobalResupplyRouteActive,
  matchesResupplyRule,
  subcontractSequencePrefix,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/stock_warehouse.py.

describe('subcontracting warehouse routes', () => {
  // get_rules_dict, stock_warehouse.py:48-57.
  test('the warehouse routing goes from stock to the subcontracting location', () => {
    expect(
      getSubcontractRouting({ lotStockId: 1n, subcontractingLocationId: 2n, resupplyTypeId: 3n }),
    ).toEqual({
      locationSrcId: 1n,
      locationDestId: 2n,
      pickingTypeId: 3n,
      action: 'pull',
    });
  });

  // _get_routes_values, stock_warehouse.py:68-92.
  test('the subcontracting route follows the resupply flag', () => {
    const route = getSubcontractRouteValues({
      companyId: 1n,
      routeName: 'Resupply Subcontractor',
      subcontractingToResupply: true,
    });
    expect(route.routeCreateValues).toEqual({
      productCategSelectable: false,
      warehouseSelectable: true,
      productSelectable: false,
      companyId: 1n,
      sequence: 10,
      name: 'Resupply Subcontractor',
    });
    expect(route.routeUpdateValues).toEqual({ active: true });
    expect(route.rulesValues).toEqual({ active: true });
    expect(
      getSubcontractRouteValues({ companyId: 1n, routeName: 'R', subcontractingToResupply: false })
        .rulesValues,
    ).toEqual({ active: false });
  });

  // _generate_global_route_rules_values, stock_warehouse.py:94-140.
  test('the global MTO and resupply rules carry their locations and routes', () => {
    const rules = getSubcontractGlobalRules({
      companyId: 1n,
      lotStockId: 11n,
      subcontractingLocationId: 12n,
      productionLocationId: 13n,
      resupplyTypeId: 14n,
      mtoRouteId: 15n,
      resupplyRouteId: 16n,
      mtoRuleName: 'WH: Stock → Subcontracting (MTO)',
      resupplyRuleName: 'WH: Subcontracting → Production',
      subcontractingToResupply: true,
    });
    expect(rules.subcontractingMtoPull.createValues).toEqual({
      procureMethod: 'make_to_order',
      companyId: 1n,
      action: 'pull',
      auto: 'manual',
      routeId: 15n,
      name: 'WH: Stock → Subcontracting (MTO)',
      locationDestId: 12n,
      locationSrcId: 11n,
      pickingTypeId: 14n,
    });
    expect(rules.subcontractingPull.createValues.routeId).toBe(16n);
    expect(rules.subcontractingPull.createValues.locationSrcId).toBe(12n);
    expect(rules.subcontractingPull.createValues.locationDestId).toBe(13n);
    expect(rules.subcontractingPull.depends).toEqual(['subcontracting_to_resupply']);
    expect(rules.subcontractingPull.updateValues).toEqual({ active: true });
  });
});

describe('subcontracting warehouse operation types', () => {
  // _get_picking_type_create_values, stock_warehouse.py:142-163.
  test('the subcontracting and resupply types take the next sequences', () => {
    const values = getSubcontractPickingTypeCreateValues({
      companyId: 1n,
      subcontractingLocationId: 12n,
      maxSequence: 10,
      subcontractingTypeName: 'Subcontracting',
      resupplyTypeName: 'Resupply Subcontractor',
    });
    expect(values.subcontractingType).toEqual({
      name: 'Subcontracting',
      code: 'mrp_operation',
      useCreateComponentsLots: true,
      sequence: 12,
      companyId: 1n,
    });
    expect(values.resupplyType).toEqual({
      name: 'Resupply Subcontractor',
      code: 'internal',
      useCreateLots: false,
      useExistingLots: true,
      defaultLocationDestId: 12n,
      sequence: 13,
      printLabel: true,
      companyId: 1n,
    });
    expect(values.maxSequence).toBe(14);
  });

  // _get_sequence_values, stock_warehouse.py:165-184.
  test('the sequence prefix counts existing subcontracting sequences', () => {
    expect(subcontractSequencePrefix('WH', 0, 'SBC')).toBe('WH/SBC/');
    expect(subcontractSequencePrefix('WH', 2, 'SBC')).toBe('WH/SBC2/');
    expect(subcontractSequencePrefix('WH', 0, 'RES')).toBe('WH/RES/');
    expect(subcontractSequencePrefix('WH', 3, 'RES')).toBe('WH/RES3/');
    const values = getSubcontractSequenceValues({
      code: 'WH',
      count: 1,
      companyId: 1n,
      subcontractingSequenceName: 'WH Sequence subcontracting',
      resupplySequenceName: 'WH Sequence Resupply Subcontractor',
    });
    expect(values.subcontractingType).toEqual({
      name: 'WH Sequence subcontracting',
      prefix: 'WH/SBC1/',
      padding: 5,
      companyId: 1n,
    });
    expect(values.resupplyType).toEqual({
      name: 'WH Sequence Resupply Subcontractor',
      prefix: 'WH/RES1/',
      padding: 5,
      companyId: 1n,
    });
  });

  // _get_picking_type_update_values, stock_warehouse.py:186-204.
  test('the resupply type follows the resupply flag and the warehouse activity', () => {
    const values = getSubcontractPickingTypeUpdateValues({
      subcontractingLocationId: 12n,
      productionLocationId: 13n,
      lotStockId: 11n,
      code: 'WH 1',
      subcontractingToResupply: true,
      active: true,
    });
    expect(values.subcontractingType).toEqual({
      active: false,
      defaultLocationSrcId: 12n,
      defaultLocationDestId: 13n,
    });
    expect(values.resupplyType).toEqual({
      defaultLocationSrcId: 11n,
      defaultLocationDestId: 12n,
      barcode: 'WH1RESUP',
      active: true,
    });
    expect(
      getSubcontractPickingTypeUpdateValues({
        subcontractingLocationId: 12n,
        productionLocationId: 13n,
        lotStockId: 11n,
        code: 'WH',
        subcontractingToResupply: true,
        active: false,
      }).resupplyType.active,
    ).toBe(false);
    expect(
      getSubcontractPickingTypeUpdateValues({
        subcontractingLocationId: 12n,
        productionLocationId: 13n,
        lotStockId: 11n,
        code: 'WH',
        subcontractingToResupply: false,
        active: true,
      }).resupplyType.active,
    ).toBe(false);
  });

  // _update_global_route_resupply_subcontractor, stock_warehouse.py:59-66.
  test('the global route stays active only with an active rule', () => {
    expect(isGlobalResupplyRouteActive(true)).toBe(true);
    expect(isGlobalResupplyRouteActive(false)).toBe(false);
  });

  // _update_resupply_rules, stock_warehouse.py:206-222.
  test('resupply rules are the ones of the given types touching a subcontracting location', () => {
    const criteria = { pickingTypeIds: [3n], subcontractingLocationIds: [12n, 13n] };
    expect(
      matchesResupplyRule({ pickingTypeId: 3n, locationSrcId: 12n, locationDestId: 99n }, criteria),
    ).toBe(true);
    expect(
      matchesResupplyRule({ pickingTypeId: 3n, locationSrcId: 99n, locationDestId: 13n }, criteria),
    ).toBe(true);
    expect(
      matchesResupplyRule({ pickingTypeId: 4n, locationSrcId: 12n, locationDestId: 13n }, criteria),
    ).toBe(false);
    expect(
      matchesResupplyRule({ pickingTypeId: 3n, locationSrcId: 98n, locationDestId: 99n }, criteria),
    ).toBe(false);
  });
});
