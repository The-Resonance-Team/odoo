import { describe, expect, test } from 'bun:test';

import {
  computePickingTypeFirst,
  computeProductInfoBannerState,
  needsMissingLotConfirmation,
  planEditPackLotLines,
  planHandleOrderLineConfiguration,
  planLotTrackedPrice,
  planSetPackLotLines,
  selectOrderlineConfigurationBranch,
} from '../index';

describe('setPackLotLines (models/pos_order_line.js:37-65)', () => {
  const currentPackLots = [
    { id: 1, lotName: 'A' },
    { id: 2, lotName: 'B' },
  ];

  test('edited lots update, untouched ones are removed and new ones created', () => {
    expect(
      planSetPackLotLines({
        currentPackLots,
        modifiedPackLotLines: { 1: 'X' },
        newPackLotLines: [{ lotName: 'C' }],
        productToWeight: false,
        setQuantity: true,
        tracking: 'serial',
      }),
    ).toEqual({
      updates: [{ id: 1, lotName: 'X' }],
      removals: [2],
      creations: [{ lotName: 'C' }],
      setQuantityByLot: true,
    });
  });

  test('the quantity is only recomputed for serial products, not weighted, when asked', () => {
    const base = {
      currentPackLots,
      modifiedPackLotLines: {},
      newPackLotLines: [],
      setQuantity: true,
      tracking: 'serial',
    };
    expect(planSetPackLotLines({ ...base, productToWeight: true }).setQuantityByLot).toBe(false);
    expect(
      planSetPackLotLines({ ...base, productToWeight: false, setQuantity: false }).setQuantityByLot,
    ).toBe(false);
    expect(
      planSetPackLotLines({ ...base, productToWeight: false, tracking: 'lot' }).setQuantityByLot,
    ).toBe(false);
  });
});

describe('lot-tracked pricing (models/accounting/product_template_accounting.js:5-35)', () => {
  const orderLines = [
    { productId: 5, quantity: 1 },
    { productId: 6, quantity: 2 },
    { productId: 5, quantity: 3 },
  ];

  test('the quantity sums every line of the variant, related lines included', () => {
    expect(
      planLotTrackedPrice({
        originalLineIsLotTracked: true,
        variantId: 5,
        quantity: 2,
        orderLines,
        relatedLines: [{ productId: 5, quantity: 4 }],
      }),
    ).toEqual({
      quantity: 8,
      relatedLines: [
        { productId: 5, quantity: 4 },
        { productId: 5, quantity: 1 },
        { productId: 5, quantity: 3 },
      ],
    });
  });

  test('anything else keeps the quantity and related lines', () => {
    expect(
      planLotTrackedPrice({
        originalLineIsLotTracked: false,
        variantId: 5,
        quantity: 2,
        orderLines,
        relatedLines: [],
      }),
    ).toEqual({ quantity: 2, relatedLines: [] });
    expect(
      planLotTrackedPrice({
        originalLineIsLotTracked: true,
        variantId: null,
        quantity: 2,
        orderLines,
        relatedLines: [],
      }),
    ).toEqual({ quantity: 2, relatedLines: [] });
  });
});

describe('pay missing lot confirmation (services/pos_store.js:112-137)', () => {
  const line = (tracking: string, hasValidLot: boolean) => ({ tracking, hasValidLot });

  test('an invalid tracked line warns while the operation type handles lots', () => {
    expect(
      needsMissingLotConfirmation({
        lines: [line('serial', false)],
        useCreateLots: true,
        useExistingLots: false,
      }),
    ).toBe(true);
    expect(
      needsMissingLotConfirmation({
        lines: [line('lot', false)],
        useCreateLots: false,
        useExistingLots: true,
      }),
    ).toBe(true);
  });

  test('valid lines, untracked lines and disabled lot modes do not warn', () => {
    expect(
      needsMissingLotConfirmation({
        lines: [line('serial', true)],
        useCreateLots: true,
        useExistingLots: true,
      }),
    ).toBe(false);
    expect(
      needsMissingLotConfirmation({
        lines: [line('consu', false)],
        useCreateLots: true,
        useExistingLots: true,
      }),
    ).toBe(false);
    expect(
      needsMissingLotConfirmation({
        lines: [line('lot', false)],
        useCreateLots: false,
        useExistingLots: false,
      }),
    ).toBe(false);
  });
});

describe('order summary and first picking type (order_summary.js:5-19, pos_order_line.js:7-9)', () => {
  test('refunded lines edit refund lots, others edit the line lots', () => {
    expect(planEditPackLotLines({ isRefunded: true })).toEqual({ source: 'refund' });
    expect(planEditPackLotLines({ isRefunded: false })).toEqual({ source: 'edit' });
  });

  test('the first loaded picking type is used', () => {
    expect(computePickingTypeFirst([{ id: 9 }, { id: 10 }])).toEqual({ id: 9 });
    expect(computePickingTypeFirst([])).toBeNull();
  });
});

describe('product info banner (components/product_info_banner/product_info_banner.js:5-12)', () => {
  test('the first warehouse is the summary and the others are listed', () => {
    expect(
      computeProductInfoBannerState([
        { available_quantity: 4, free_qty: 2, uom: 'Unit' },
        { available_quantity: 1, free_qty: 1, uom: 'Box' },
      ]),
    ).toEqual({
      otherWarehouses: [{ available_quantity: 1, free_qty: 1, uom: 'Box' }],
      availableQuantity: 4,
      freeQty: 2,
      uom: 'Unit',
    });
  });

  test('no warehouse leaves the summary undefined', () => {
    expect(computeProductInfoBannerState([])).toEqual({
      otherWarehouses: [],
      availableQuantity: undefined,
      freeQty: undefined,
      uom: undefined,
    });
  });
});

describe('order line configuration (services/pos_store.js:19-63)', () => {
  test('only tracked lines are configured, when requested or barcoded', () => {
    expect(
      planHandleOrderLineConfiguration({ configure: true, hasCode: false, isTracked: true }),
    ).toBe('configure');
    expect(
      planHandleOrderLineConfiguration({ configure: false, hasCode: true, isTracked: true }),
    ).toBe('configure');
    expect(
      planHandleOrderLineConfiguration({ configure: false, hasCode: false, isTracked: true }),
    ).toBe('base');
    expect(
      planHandleOrderLineConfiguration({ configure: true, hasCode: true, isTracked: false }),
    ).toBe('base');
  });

  test('lot products take the price branch, serial products the pack lot branch', () => {
    expect(selectOrderlineConfigurationBranch('lot')).toBe('lot-price');
    expect(selectOrderlineConfigurationBranch('serial')).toBe('serial-lots');
    expect(selectOrderlineConfigurationBranch('consu')).toBe('base');
  });
});
