import { describe, expect, test } from 'bun:test';

import {
  appendSubcontractingLine,
  applySubcontractingCost,
  computeComponentAvailableQty,
  computeComponentForecastAvailableQty,
  computeSubcontractComponentAvailability,
  getSubcontractingLine,
  isPdfDocSubcontract,
  isSubcontractAvailable,
  mergeSubcontractComponentFields,
  shouldComputeSubcontractingData,
  subcontractSellerSource,
} from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/report/mrp_report_bom_structure.py.

describe('subcontracting BoM report lines', () => {
  // _get_subcontracting_line, mrp_report_bom_structure.py:10-21.
  test('the subcontracting line divides the converted price by the UoM ratio', () => {
    expect(
      getSubcontractingLine({
        seller: {
          partnerDisplayName: 'Subcontractor',
          partnerId: 7n,
          uomFactor: 2,
          priceInCompanyCurrency: 10,
        },
        bomUomFactor: 1,
        bomUomName: 'Units',
        bomQuantity: 3,
        level: null,
      }),
    ).toEqual({
      name: 'Subcontractor',
      partnerId: 7n,
      quantity: 3,
      uom: 'Units',
      bomCost: 15,
      level: 0,
    });
    expect(() =>
      getSubcontractingLine({
        seller: { partnerDisplayName: 'S', partnerId: 7n, uomFactor: 1, priceInCompanyCurrency: 1 },
        bomUomFactor: 0,
        bomUomName: 'U',
        bomQuantity: 1,
        level: 1,
      }),
    ).toThrow('float division by zero');
  });

  // _get_component_available_qty, mrp_report_bom_structure.py:23-28.
  test('a subcontract BoM adds the subcontractor free quantity', () => {
    expect(computeComponentAvailableQty(5, 'subcontract', 2)).toBe(7);
    expect(computeComponentAvailableQty(5, 'normal', 2)).toBe(5);
  });

  // _get_pdf_doc, mrp_report_bom_structure.py:30-34.
  test('a doc is subcontract when one line is', () => {
    expect(isPdfDocSubcontract([{ type: 'component' }, { type: 'subcontract' }])).toBe(true);
    expect(isPdfDocSubcontract([{ type: 'component' }])).toBe(false);
    expect(isPdfDocSubcontract([])).toBe(false);
  });

  // _get_component_forecast_available_qty, mrp_report_bom_structure.py:36-41.
  test('a component of a subcontract BoM adds the subcontractor free quantity', () => {
    expect(computeComponentForecastAvailableQty(5, 'subcontract', 2)).toBe(7);
    expect(computeComponentForecastAvailableQty(5, null, 2)).toBe(5);
    expect(computeComponentForecastAvailableQty(5, 'normal', 2)).toBe(5);
  });
});

describe('subcontracting BoM data', () => {
  // _get_bom_data, mrp_report_bom_structure.py:43-74.
  test('subcontracting data is computed for a subcontract BoM or under one, unless minimized', () => {
    expect(shouldComputeSubcontractingData('subcontract', null, false)).toBe(true);
    expect(shouldComputeSubcontractingData('normal', 'subcontract', false)).toBe(true);
    expect(shouldComputeSubcontractingData('normal', null, false)).toBe(false);
    expect(shouldComputeSubcontractingData('subcontract', null, true)).toBe(false);
  });

  test('the seller source is the product for a subcontract BoM with a product', () => {
    expect(subcontractSellerSource(false, 'subcontract')).toBe('template');
    expect(subcontractSellerSource(true, 'subcontract')).toBe('product');
    expect(subcontractSellerSource(true, 'normal')).toBe('none');
  });

  test('the subcontracting cost is added to the BoM and unit costs', () => {
    expect(
      applySubcontractingCost({
        bomCost: 20,
        bomUnitCost: 2,
        subcontractingBomCost: 10,
        convertedBomCost: 1,
      }),
    ).toEqual({ bomCost: 30, bomUnitCost: 3 });
  });

  test('the subcontractor on-hand quantity can mark the BoM available', () => {
    expect(isSubcontractAvailable(5, 5)).toBe(true);
    expect(isSubcontractAvailable(5, 6)).toBe(false);
  });

  // _get_component_data, mrp_report_bom_structure.py:76-104.
  test('a routed storable component is unavailable when the free quantities miss', () => {
    expect(
      computeSubcontractComponentAvailability({
        hasRouteName: true,
        isStorable: true,
        freeToManufactureQty: 2,
        subcontractFreeQty: 3,
        lineQuantity: 10,
      }),
    ).toEqual({ missingQty: 5, availabilityState: 'unavailable', availabilityDelay: 0 });
    expect(
      computeSubcontractComponentAvailability({
        hasRouteName: true,
        isStorable: true,
        freeToManufactureQty: 7,
        subcontractFreeQty: 3,
        lineQuantity: 10,
      }),
    ).toEqual({ missingQty: 0, availabilityState: 'available', availabilityDelay: 0 });
    expect(
      computeSubcontractComponentAvailability({
        hasRouteName: false,
        isStorable: true,
        freeToManufactureQty: 0,
        subcontractFreeQty: 0,
        lineQuantity: 10,
      }),
    ).toBeNull();
    expect(
      computeSubcontractComponentAvailability({
        hasRouteName: true,
        isStorable: false,
        freeToManufactureQty: 0,
        subcontractFreeQty: 0,
        lineQuantity: 10,
      }),
    ).toBeNull();
  });
});

describe('subcontracting BoM array lines', () => {
  const lines = [
    { name: 'Component', quantity: 1 },
    { name: 'Other', quantity: 2 },
  ];
  const components = [
    { name: 'Component', subcontractFreeQty: 4, subcontractQtyOnHand: 6 },
    { name: 'Other', subcontractFreeQty: undefined },
  ];

  // _get_bom_array_lines, mrp_report_bom_structure.py:106-127.
  test('component subcontract quantities are copied by name when set', () => {
    expect(mergeSubcontractComponentFields(lines, components)).toEqual([
      { name: 'Component', quantity: 1, subcontractFreeQty: 4, subcontractQtyOnHand: 6 },
      { name: 'Other', quantity: 2 },
    ]);
  });

  test('the subcontracting line visibility follows the level and unfolding', () => {
    const subcontracting = {
      name: 'Subcontracting: Subcontractor',
      quantity: 1,
      bomCost: 10,
      level: 2,
    };
    const appended = appendSubcontractingLine(lines, subcontracting, {
      level: 1,
      unfolded: false,
      parentUnfolded: false,
    });
    expect(appended[2]).toEqual({
      name: 'Subcontracting: Subcontractor',
      type: 'subcontract',
      uom: false,
      quantity: 1,
      bomCost: 10,
      level: 2,
      visible: true,
    });
    expect(
      appendSubcontractingLine(lines, subcontracting, {
        level: 2,
        unfolded: false,
        parentUnfolded: false,
      })[2],
    ).toMatchObject({ visible: false });
    expect(
      appendSubcontractingLine(lines, subcontracting, {
        level: 2,
        unfolded: true,
        parentUnfolded: false,
      })[2],
    ).toMatchObject({ visible: true });
    expect(
      appendSubcontractingLine(lines, subcontracting, {
        level: 2,
        unfolded: false,
        parentUnfolded: true,
      })[2],
    ).toMatchObject({ visible: true });
  });
});
