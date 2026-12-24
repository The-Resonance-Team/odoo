import { describe, expect, test } from 'bun:test';

import {
  canBeMergedWith,
  computeInfoListClasses,
  computeLineScreenValues,
  computeQuantityByLot,
  extendDataServiceOptions,
  formatPackLotLineData,
  formatPackLotLines,
  getPackLotLinesToEdit,
  hasValidProductLot,
  isAllowOnlyOneLot,
  isLotTracked,
  isTracked,
  mergePackLots,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_stock/static/src/app/**/*.js
// (pinned 67611077d3ee), lines cited per describe.

describe('getPackLotLinesToEdit (models/pos_order_line.js:11-27)', () => {
  test('one row per unit, at least one, reusing the existing lots', () => {
    expect(
      getPackLotLinesToEdit({
        packLotLines: [{ id: 4, lotName: 'A' }],
        qty: 3,
        isAllowOnlyOneLot: false,
      }),
    ).toEqual([{ id: 4, text: 'A' }, { text: '' }, { text: '' }]);
  });

  test('a single-lot product only edits the first row', () => {
    expect(
      getPackLotLinesToEdit({
        packLotLines: [{ id: 4, lotName: 'A' }],
        qty: 3,
        isAllowOnlyOneLot: true,
      }),
    ).toEqual([{ id: 4, text: 'A' }]);
  });

  test('fractional quantities round up and negative quantities use their absolute value', () => {
    expect(getPackLotLinesToEdit({ packLotLines: [], qty: 0.5, isAllowOnlyOneLot: false })).toEqual(
      [{ text: '' }],
    );
    expect(
      getPackLotLinesToEdit({
        packLotLines: [{ id: 1, lotName: 'A' }],
        qty: -3,
        isAllowOnlyOneLot: false,
      }),
    ).toHaveLength(3);
  });
});

describe('hasValidProductLot (models/pos_order_line.js:96-100)', () => {
  test('serial lines need one lot per unit, lot lines need one', () => {
    expect(hasValidProductLot({ tracking: 'serial', qty: 2, packLotCount: 2 })).toBe(true);
    expect(hasValidProductLot({ tracking: 'serial', qty: 2, packLotCount: 1 })).toBe(false);
    expect(hasValidProductLot({ tracking: 'lot', qty: 2, packLotCount: 1 })).toBe(true);
    expect(hasValidProductLot({ tracking: 'lot', qty: 2, packLotCount: 0 })).toBe(false);
  });
});

describe('tracking predicates (models/pos_order_line.js:110-124, product_template.js:5-16)', () => {
  test('isLotTracked requires lot tracking and a lot entry mode', () => {
    expect(isLotTracked({ tracking: 'lot', useCreateLots: true, useExistingLots: false })).toBe(
      true,
    );
    expect(isLotTracked({ tracking: 'serial', useCreateLots: true, useExistingLots: true })).toBe(
      false,
    );
    expect(isLotTracked({ tracking: 'lot', useCreateLots: false, useExistingLots: false })).toBe(
      false,
    );
  });

  test('isTracked accepts lot and serial tracking', () => {
    expect(isTracked({ tracking: 'serial', useCreateLots: false, useExistingLots: true })).toBe(
      true,
    );
    expect(isTracked({ tracking: 'lot', useCreateLots: true, useExistingLots: true })).toBe(true);
    expect(isTracked({ tracking: 'consu', useCreateLots: true, useExistingLots: true })).toBe(
      false,
    );
    expect(isTracked({ tracking: 'lot', useCreateLots: false, useExistingLots: false })).toBe(
      false,
    );
  });

  test('isAllowOnlyOneLot covers lots, no UoM and non-groupable UoMs', () => {
    expect(isAllowOnlyOneLot({ tracking: 'lot', hasUom: true, uomIsPosGroupable: true })).toBe(
      true,
    );
    expect(isAllowOnlyOneLot({ tracking: 'serial', hasUom: false, uomIsPosGroupable: true })).toBe(
      true,
    );
    expect(isAllowOnlyOneLot({ tracking: 'serial', hasUom: true, uomIsPosGroupable: false })).toBe(
      true,
    );
    expect(isAllowOnlyOneLot({ tracking: 'serial', hasUom: true, uomIsPosGroupable: true })).toBe(
      false,
    );
  });
});

describe('canBeMergedWith (models/pos_order_line.js:102-108)', () => {
  test('lot tracked lines need the same first lot, others follow the base decision', () => {
    expect(
      canBeMergedWith({ baseCanMerge: true, isLotTracked: true, lotName: 'A', otherLotName: 'A' }),
    ).toBe(true);
    expect(
      canBeMergedWith({ baseCanMerge: true, isLotTracked: true, lotName: 'A', otherLotName: 'B' }),
    ).toBe(false);
    expect(
      canBeMergedWith({ baseCanMerge: true, isLotTracked: false, lotName: 'A', otherLotName: 'B' }),
    ).toBe(true);
    expect(
      canBeMergedWith({
        baseCanMerge: false,
        isLotTracked: false,
        lotName: 'A',
        otherLotName: 'A',
      }),
    ).toBe(false);
  });
});

describe('setQuantityByLot and merge (models/pos_order_line.js:88-127)', () => {
  test('the quantity is the pack lot count, keeping the line sign', () => {
    expect(computeQuantityByLot({ qty: 2, packLotCount: 3 })).toBe(3);
    expect(computeQuantityByLot({ qty: -2, packLotCount: 3 })).toBe(-3);
  });

  test('merge keeps only pack lots whose name is new', () => {
    const existing = [{ lotName: 'A' }, { lotName: 'B' }];
    expect(mergePackLots(existing, [{ lotName: 'B' }, { lotName: 'C' }])).toEqual([
      { lotName: 'C' },
    ]);
  });
});

describe('pack lot formatting (models/pos_order_line.js:129-134, models/pos_order.js:35-45)', () => {
  test('the line label says Lot or SN', () => {
    expect(formatPackLotLines(['A', null], 'lot')).toEqual(['Lot A', 'Lot ']);
    expect(formatPackLotLines(['A'], 'serial')).toEqual(['SN A']);
  });

  test('the receipt data label adds a colon and accepts translated labels', () => {
    expect(formatPackLotLineData(['A'], 'lot')).toEqual(['Lot: A']);
    expect(formatPackLotLineData(['A'], 'serial', { lot: 'Lote', serial: 'NS' })).toEqual([
      'NS: A',
    ]);
  });
});

describe('orderline component (components/orderline/orderline.js:5-24)', () => {
  test('info list spacing tightens with pack lot lines', () => {
    expect(computeInfoListClasses('base', 2)).toBe('gap-2 mt-1');
    expect(computeInfoListClasses('base', 0)).toBe('base');
  });

  test('line screen values get lot lines only for tracked products', () => {
    expect(computeLineScreenValues({}, 'lot', ['Lot A'])).toEqual({});
    expect(computeLineScreenValues({ name: 'x' }, 'lot', ['Lot A'])).toEqual({
      name: 'x',
      lotLines: ['Lot A'],
    });
    expect(computeLineScreenValues({ name: 'x' }, 'serial', undefined)).toEqual({
      name: 'x',
      lotLines: [],
    });
    expect(computeLineScreenValues({ name: 'x' }, 'consu', ['Lot A'])).toEqual({
      name: 'x',
      lotLines: false,
    });
  });
});

describe('data_service_options.js:5-11', () => {
  test('pack lots are prepended to the dynamic and cascade-delete models', () => {
    expect(extendDataServiceOptions({ dynamicModels: ['a'], cascadeDeleteModels: ['b'] })).toEqual({
      dynamicModels: ['pos.pack.operation.lot', 'a'],
      cascadeDeleteModels: ['pos.pack.operation.lot', 'b'],
    });
  });
});
