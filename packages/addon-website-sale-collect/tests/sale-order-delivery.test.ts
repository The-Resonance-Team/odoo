import { describe, expect, test } from 'bun:test';

import {
  checkCartReadyForDelivery,
  planDeliveryMethodSwitch,
  planPendingCacSelection,
  planPickupFiscalPosition,
  planPickupLocation,
  planPickupWarehouse,
  prepareInStoreDefaultLocationData,
  type PickupLocationValues,
} from '@odoo/addon-website-sale-collect';

const pickupValues: PickupLocationValues = {
  id: 7,
  name: 'Store',
  street: 'Main Street',
  city: 'Brussels',
  state: '',
  zip_code: '1000',
  country_code: 'BE',
  latitude: 50.85,
  longitude: 4.35,
};

describe('_compute_warehouse_id (sale_order.py:11-22)', () => {
  test('in-store orders with a pickup location take its warehouse', () => {
    expect(
      planPickupWarehouse([
        { id: 1, carrierDeliveryType: 'in_store', pickupLocationId: 7 },
        { id: 2, carrierDeliveryType: 'in_store', pickupLocationId: null },
        { id: 3, carrierDeliveryType: 'fixed', pickupLocationId: 8 },
      ]),
    ).toEqual({ pickupOrderIds: [1], warehouseByOrder: new Map([[1, 7]]) });
  });
});

describe('_compute_fiscal_position_id (sale_order.py:24-38)', () => {
  const order = {
    id: 1,
    carrierDeliveryType: 'in_store',
    pickupLocationId: 7,
    companyId: 1,
    partnerId: 2,
    warehousePartnerId: 3,
  };

  test('the Odoo test: the pickup location partner selects the fiscal position', () => {
    expect(planPickupFiscalPosition([order], () => 42)).toEqual(new Map([[1, 42]]));
  });

  test('orders without pickup data keep the super compute', () => {
    expect(
      planPickupFiscalPosition(
        [
          { ...order, pickupLocationId: null },
          { ...order, carrierDeliveryType: 'fixed' },
        ],
        () => 42,
      ),
    ).toEqual(new Map());
  });
});

describe('_set_delivery_method (sale_order.py:40-54)', () => {
  test('leaving in-store recomputes warehouse, fiscal position and changed taxes', () => {
    expect(
      planDeliveryMethodSwitch({
        currentCarrierInStore: true,
        nextCarrierInStore: false,
        fiscalPositionBefore: 1,
        fiscalPositionAfter: 2,
      }),
    ).toEqual({ recomputeWarehouse: true, recomputeFiscalPosition: true, recomputeTaxes: true });
  });

  test('an unchanged fiscal position does not recompute taxes', () => {
    expect(
      planDeliveryMethodSwitch({
        currentCarrierInStore: true,
        nextCarrierInStore: false,
        fiscalPositionBefore: 1,
        fiscalPositionAfter: 1,
      }).recomputeTaxes,
    ).toBe(false);
  });

  test('staying in-store recomputes nothing', () => {
    expect(
      planDeliveryMethodSwitch({
        currentCarrierInStore: true,
        nextCarrierInStore: true,
        fiscalPositionBefore: 1,
        fiscalPositionAfter: 2,
      }),
    ).toEqual({ recomputeWarehouse: false, recomputeFiscalPosition: false, recomputeTaxes: false });
  });
});

describe('set_pickup_location (sale_order.py:62-78)', () => {
  test('the Odoo test: a pickup location assigns its warehouse', () => {
    expect(
      planPickupLocation({
        carrierInStore: true,
        pickupLocationId: 7,
        fiscalPositionBefore: null,
        fiscalPositionAfter: 7,
      }),
    ).toEqual({
      setWarehouseFromPickup: true,
      warehouseId: 7,
      recomputeWarehouse: false,
      recomputeFiscalPosition: true,
      recomputeTaxes: true,
    });
  });

  test('clearing the pickup location recomputes the warehouse', () => {
    expect(
      planPickupLocation({
        carrierInStore: true,
        pickupLocationId: null,
        fiscalPositionBefore: 1,
        fiscalPositionAfter: 1,
      }),
    ).toEqual({
      setWarehouseFromPickup: false,
      warehouseId: null,
      recomputeWarehouse: true,
      recomputeFiscalPosition: false,
      recomputeTaxes: false,
    });
  });

  test('another delivery type does nothing', () => {
    expect(
      planPickupLocation({
        carrierInStore: false,
        pickupLocationId: 7,
        fiscalPositionBefore: 1,
        fiscalPositionAfter: 2,
      }),
    ).toEqual({
      setWarehouseFromPickup: false,
      warehouseId: null,
      recomputeWarehouse: false,
      recomputeFiscalPosition: false,
      recomputeTaxes: false,
    });
  });
});

describe('_is_cart_ready_for_delivery (sale_order.py:80-107)', () => {
  const base = {
    superReady: true,
    carrierDeliveryType: 'in_store',
    hasPickupLocation: true,
    warehouseId: 5,
    shopWarehouseId: 6,
    isInStock: () => true,
  };

  test('a ready in-store cart', () => {
    expect(checkCartReadyForDelivery(base)).toEqual({ ready: true, alerts: [] });
  });

  test('a store must be chosen', () => {
    expect(checkCartReadyForDelivery({ ...base, hasPickupLocation: false })).toEqual({
      ready: false,
      alerts: ['Please choose a store to collect your order.'],
    });
  });

  test('the selected store must have the stock', () => {
    expect(checkCartReadyForDelivery({ ...base, isInStock: () => false })).toEqual({
      ready: false,
      alerts: ['Some products are not available in the selected store.'],
    });
  });

  test('another method checks the shop warehouse and has its own alert', () => {
    const checked: number[] = [];
    const result = checkCartReadyForDelivery({
      ...base,
      carrierDeliveryType: 'fixed',
      isInStock: (warehouseId, addAlerts) => {
        checked.push(warehouseId);
        expect(addAlerts).toBe(true);
        return false;
      },
    });
    expect(checked).toEqual([6]);
    expect(result).toEqual({
      ready: false,
      alerts: [
        'Unfortunately, we can not deliver this order with the selected delivery method. Please update your choice and try again.',
      ],
    });
  });

  test('no warehouse skips the stock check and keeps the super readiness', () => {
    expect(
      checkCartReadyForDelivery({
        ...base,
        superReady: false,
        warehouseId: null,
      }),
    ).toEqual({ ready: false, alerts: [] });
  });
});

describe('_prepare_in_store_default_location_data (sale_order.py:109-124)', () => {
  const methods = [
    { id: 1, deliveryType: 'in_store', warehouseIds: [5] },
    { id: 2, deliveryType: 'in_store', warehouseIds: [5, 6] },
    { id: 3, deliveryType: 'fixed', warehouseIds: [5] },
  ];

  test('a single-warehouse in-store method with an address becomes a default', () => {
    const result = prepareInStoreDefaultLocationData({
      deliveryMethods: methods,
      preparePickupLocationData: (warehouseId) => (warehouseId === 5 ? pickupValues : null),
      getInsufficientStockData: () => new Map([[9, 2]]),
    });
    expect(result).toEqual({
      default_pickup_locations: {
        1: { pickup_location_data: pickupValues, insufficient_stock_data: new Map([[9, 2]]) },
      },
    });
  });

  test('an invalid address is skipped', () => {
    expect(
      prepareInStoreDefaultLocationData({
        deliveryMethods: methods,
        preparePickupLocationData: () => null,
        getInsufficientStockData: () => new Map(),
      }),
    ).toEqual({ default_pickup_locations: {} });
  });
});

describe('_apply_pending_cac_selection (sale_order.py:169-183)', () => {
  const inStoreDeliveryMethod = { id: 1, productListPrice: 5 };

  test('an in-store selection sets the line and the pickup location', () => {
    expect(
      planPendingCacSelection({
        selection: { type: 'in_store', pickup_location_data: pickupValues },
        inStoreDeliveryMethod,
        deliveryMethodIds: [],
      }),
    ).toEqual({
      kind: 'in_store',
      deliveryMethodId: 1,
      price: 5,
      pickupLocationData: pickupValues,
    });
  });

  test('an in-store selection is ignored without an in-store method', () => {
    expect(
      planPendingCacSelection({
        selection: { type: 'in_store' },
        inStoreDeliveryMethod: null,
        deliveryMethodIds: [],
      }),
    ).toBeNull();
  });

  test('a delivery selection applies only an available method', () => {
    expect(
      planPendingCacSelection({
        selection: { type: 'delivery', dm_id: 4 },
        inStoreDeliveryMethod,
        deliveryMethodIds: [4, 5],
      }),
    ).toEqual({ kind: 'delivery', deliveryMethodId: 4 });
    expect(
      planPendingCacSelection({
        selection: { type: 'delivery', dm_id: 6 },
        inStoreDeliveryMethod,
        deliveryMethodIds: [4, 5],
      }),
    ).toBeNull();
  });

  test('an unknown selection type is ignored', () => {
    expect(
      planPendingCacSelection({
        selection: {},
        inStoreDeliveryMethod,
        deliveryMethodIds: [1],
      }),
    ).toBeNull();
  });
});
