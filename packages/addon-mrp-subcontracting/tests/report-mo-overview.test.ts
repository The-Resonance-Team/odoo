import { describe, expect, test } from 'bun:test';

import {
  componentSummaryUpdate,
  footerColspan,
  formatComponentMoveQuantities,
  getSubcontractLocationIds,
  moSummaryIsSubcontract,
  shouldCheckComponentReceipt,
  shouldComputeWarehouseReplenishment,
  shouldGetComponentReplenishment,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/report/mrp_report_mo_overview.py.

const unit = { id: 1n, factor: 1 };
const double = { id: 2n, factor: 2 };

describe('subcontracting MO overview report', () => {
  // _include_pdf_specifics, mrp_report_mo_overview.py:8-12.
  test('a subcontracting summary with availabilities adds one footer column', () => {
    expect(footerColspan(5, true, true)).toBe(6);
    expect(footerColspan(5, true, false)).toBe(5);
    expect(footerColspan(5, false, true)).toBe(5);
  });

  // _get_mo_summary, mrp_report_mo_overview.py:14-18.
  test('a production with a subcontractor has a subcontract summary', () => {
    expect(moSummaryIsSubcontract(7n)).toBe(true);
    expect(moSummaryIsSubcontract(null)).toBe(false);
  });

  // _should_get_component_replenishment, mrp_report_mo_overview.py:20-24.
  test('a subcontracted make-to-stock component gets no replenishment', () => {
    expect(shouldGetComponentReplenishment(7n, 'make_to_stock')).toBe(false);
    expect(shouldGetComponentReplenishment(7n, 'make_to_order')).toBe(true);
    expect(shouldGetComponentReplenishment(null, 'make_to_stock')).toBe(true);
  });

  // _get_components_data, mrp_report_mo_overview.py:26-49.
  test('warehouse replenishment needs an open subcontracted production with components', () => {
    expect(
      shouldComputeWarehouseReplenishment({
        subcontractorId: 7n,
        productionState: 'confirmed',
        componentCount: 2,
      }),
    ).toBe(true);
    expect(
      shouldComputeWarehouseReplenishment({
        subcontractorId: 7n,
        productionState: 'done',
        componentCount: 2,
      }),
    ).toBe(false);
    expect(
      shouldComputeWarehouseReplenishment({
        subcontractorId: null,
        productionState: 'confirmed',
        componentCount: 2,
      }),
    ).toBe(false);
    expect(
      shouldComputeWarehouseReplenishment({
        subcontractorId: 7n,
        productionState: 'confirmed',
        componentCount: 0,
      }),
    ).toBe(false);
  });

  test('a first to-order replenishment marks the component', () => {
    expect(componentSummaryUpdate([{ summary: { model: 'to_order' } }])).toEqual({
      state: 'to_order',
      formattedState: 'To Order',
    });
    expect(componentSummaryUpdate([{ summary: { model: 'stock' } }])).toBeNull();
    expect(componentSummaryUpdate([])).toBeNull();
  });

  // _format_component_move, mrp_report_mo_overview.py:52-63.
  test('component quantities are converted to the move UoM with a clamped free quantity', () => {
    expect(
      formatComponentMoveQuantities({
        productFreeQty: -2,
        productQtyAvailable: 5,
        productUom: unit,
        moveUom: double,
        digits: 2,
      }),
    ).toEqual({ subcontractFreeQty: 0, subcontractQtyOnHand: 2.5 });
    expect(shouldCheckComponentReceipt(7n, 'make_to_order')).toBe(true);
    expect(shouldCheckComponentReceipt(7n, 'make_to_stock')).toBe(false);
    expect(shouldCheckComponentReceipt(null, 'make_to_order')).toBe(false);
  });

  // _get_location_ids, mrp_report_mo_overview.py:65-70.
  test('subcontract locations are the picking or the source subtree', () => {
    const base = {
      subcontractorId: 7n,
      warehouseLocation: false,
      firstPickingLocationId: 9n,
      locationSrcChildIds: [1n, 2n],
      baseIds: [3n],
    };
    expect(getSubcontractLocationIds(base)).toEqual([1n, 2n]);
    expect(getSubcontractLocationIds({ ...base, warehouseLocation: true })).toEqual([9n]);
    expect(
      getSubcontractLocationIds({ ...base, warehouseLocation: true, firstPickingLocationId: null }),
    ).toEqual([]);
    expect(getSubcontractLocationIds({ ...base, subcontractorId: null })).toEqual([3n]);
  });
});
