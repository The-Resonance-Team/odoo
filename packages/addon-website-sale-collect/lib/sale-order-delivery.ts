// Delivery and pickup plans of a Click & Collect sale order
// (website_sale_collect/models/sale_order.py:11-124,169-183).

import type { PickupLocationValues } from './pickup-location';

/** One order as read by the pickup plans (sale_order.py:11-38). */
export interface PickupOrderRef {
  readonly id: number;
  readonly carrierDeliveryType: string;
  readonly pickupLocationId: number | null;
}

/** The warehouse assignment of the pickup orders (sale_order.py:11-22). */
export interface PickupWarehousePlan {
  readonly pickupOrderIds: number[];
  readonly warehouseByOrder: ReadonlyMap<number, number>;
}

/**
 * `_compute_warehouse_id` (sale_order.py:11-22): an in-store order with a
 * selected pickup location takes the warehouse from that location, and is
 * excluded from the super compute.
 */
export function planPickupWarehouse(orders: readonly PickupOrderRef[]): PickupWarehousePlan {
  const pickupOrderIds: number[] = [];
  const warehouseByOrder = new Map<number, number>();
  for (const order of orders) {
    if (order.carrierDeliveryType === 'in_store' && order.pickupLocationId != null) {
      pickupOrderIds.push(order.id);
      warehouseByOrder.set(order.id, order.pickupLocationId);
    }
  }
  return { pickupOrderIds, warehouseByOrder };
}

/** One order as read by the fiscal position compute (sale_order.py:24-38). */
export interface PickupFiscalOrder extends PickupOrderRef {
  readonly companyId: number;
  readonly partnerId: number;
  readonly warehousePartnerId: number;
}

/**
 * `_compute_fiscal_position_id` (sale_order.py:24-38): the pickup orders get
 * the fiscal position of their partner with the selected store as delivery
 * address; the others keep the super compute. `getFiscalPosition` is the
 * caller's `account.fiscal.position._get_fiscal_position`.
 */
export function planPickupFiscalPosition(
  orders: readonly PickupFiscalOrder[],
  getFiscalPosition: (order: PickupFiscalOrder) => number | null,
): Map<number, number | null> {
  const fiscalPositionByOrder = new Map<number, number | null>();
  for (const order of orders) {
    if (order.carrierDeliveryType === 'in_store' && order.pickupLocationId != null) {
      fiscalPositionByOrder.set(order.id, getFiscalPosition(order));
    }
  }
  return fiscalPositionByOrder;
}

/** What `_set_delivery_method` must recompute (sale_order.py:40-54). */
export interface DeliveryMethodSwitchPlan {
  readonly recomputeWarehouse: boolean;
  readonly recomputeFiscalPosition: boolean;
  readonly recomputeTaxes: boolean;
}

/**
 * `_set_delivery_method` (sale_order.py:40-54): switching away from an
 * in-store method recomputes the warehouse and the fiscal position, and the
 * taxes too when the fiscal position changed.
 */
export function planDeliveryMethodSwitch(input: {
  readonly currentCarrierInStore: boolean;
  readonly nextCarrierInStore: boolean;
  readonly fiscalPositionBefore: number | null;
  readonly fiscalPositionAfter: number | null;
}): DeliveryMethodSwitchPlan {
  const wasInStoreOrder = input.currentCarrierInStore && !input.nextCarrierInStore;
  return {
    recomputeWarehouse: wasInStoreOrder,
    recomputeFiscalPosition: wasInStoreOrder,
    recomputeTaxes: wasInStoreOrder && input.fiscalPositionBefore !== input.fiscalPositionAfter,
  };
}

/** What `set_pickup_location` must set or recompute (sale_order.py:62-78). */
export interface PickupLocationPlan {
  readonly setWarehouseFromPickup: boolean;
  readonly warehouseId: number | null;
  readonly recomputeWarehouse: boolean;
  readonly recomputeFiscalPosition: boolean;
  readonly recomputeTaxes: boolean;
}

/**
 * `set_pickup_location` (sale_order.py:62-78): only in-store orders react. A
 * selected pickup location sets the warehouse and recomputes the fiscal
 * position; clearing it recomputes the warehouse. Taxes are recomputed when
 * the fiscal position changed.
 */
export function planPickupLocation(input: {
  readonly carrierInStore: boolean;
  readonly pickupLocationId: number | null;
  readonly fiscalPositionBefore: number | null;
  readonly fiscalPositionAfter: number | null;
}): PickupLocationPlan {
  if (!input.carrierInStore) {
    return {
      setWarehouseFromPickup: false,
      warehouseId: null,
      recomputeWarehouse: false,
      recomputeFiscalPosition: false,
      recomputeTaxes: false,
    };
  }
  const hasPickupLocation = input.pickupLocationId != null;
  return {
    setWarehouseFromPickup: hasPickupLocation,
    warehouseId: hasPickupLocation ? input.pickupLocationId : null,
    recomputeWarehouse: !hasPickupLocation,
    recomputeFiscalPosition: hasPickupLocation,
    recomputeTaxes: input.fiscalPositionBefore !== input.fiscalPositionAfter,
  };
}

/** The readiness check and its blocking alerts (sale_order.py:80-107). */
export interface CartReadiness {
  readonly ready: boolean;
  readonly alerts: string[];
}

/** Arguments of `_is_cart_ready_for_delivery` (sale_order.py:80-107). */
export interface CartReadinessInput {
  readonly superReady: boolean;
  readonly carrierDeliveryType: string;
  readonly hasPickupLocation: boolean;
  readonly warehouseId: number | null;
  readonly shopWarehouseId: number | null;
  readonly isInStock: (warehouseId: number, addAlerts: boolean) => boolean;
}

/**
 * `_is_cart_ready_for_delivery` (sale_order.py:80-107): an in-store order
 * needs a pickup location and stock in the selected store, even when
 * out-of-stock orders are allowed; other methods check the shop warehouse.
 * The alerts are the blocking messages added to the cart.
 */
export function checkCartReadyForDelivery(input: CartReadinessInput): CartReadiness {
  const alerts: string[] = [];
  const inStore = input.carrierDeliveryType === 'in_store';
  if (inStore && !input.hasPickupLocation) {
    alerts.push('Please choose a store to collect your order.');
    return { ready: false, alerts };
  }

  const warehouseId = inStore ? input.warehouseId : input.shopWarehouseId;
  if (warehouseId != null && !input.isInStock(warehouseId, true)) {
    alerts.push(
      inStore
        ? 'Some products are not available in the selected store.'
        : 'Unfortunately, we can not deliver this order with the selected delivery method. Please update your choice and try again.',
    );
    return { ready: false, alerts };
  }

  return { ready: input.superReady, alerts };
}

/** The default pickup locations of the available in-store methods
 * (sale_order.py:109-124). */
export interface InStoreDefaultLocationData {
  default_pickup_locations: Record<
    number,
    {
      pickup_location_data: PickupLocationValues;
      insufficient_stock_data: Map<number, number>;
    }
  >;
}

/**
 * `_prepare_in_store_default_location_data` (sale_order.py:109-124): a store
 * with a single warehouse and a valid address becomes the default pickup
 * location of its delivery method, with its insufficient stock data.
 */
export function prepareInStoreDefaultLocationData(input: {
  readonly deliveryMethods: readonly {
    readonly id: number;
    readonly deliveryType: string;
    readonly warehouseIds: readonly number[];
  }[];
  readonly preparePickupLocationData: (warehouseId: number) => PickupLocationValues | null;
  readonly getInsufficientStockData: (warehouseId: number) => Map<number, number>;
}): InStoreDefaultLocationData {
  const defaultPickupLocations: InStoreDefaultLocationData['default_pickup_locations'] = {};
  for (const deliveryMethod of input.deliveryMethods) {
    if (deliveryMethod.deliveryType === 'in_store' && deliveryMethod.warehouseIds.length === 1) {
      const warehouseId = deliveryMethod.warehouseIds[0];
      const pickupLocationData = input.preparePickupLocationData(warehouseId);
      if (pickupLocationData) {
        defaultPickupLocations[deliveryMethod.id] = {
          pickup_location_data: pickupLocationData,
          insufficient_stock_data: input.getInsufficientStockData(warehouseId),
        };
      }
    }
  }
  return { default_pickup_locations: defaultPickupLocations };
}

/** A selection made on the product page before the cart existed
 * (website.py:18-25). */
export interface PendingCacSelection {
  readonly type?: string;
  readonly pickup_location_data?: PickupLocationValues;
  readonly dm_id?: number;
}

/** The operations `_apply_pending_cac_selection` performs
 * (sale_order.py:169-183). */
export type PendingCacSelectionPlan =
  | {
      readonly kind: 'in_store';
      readonly deliveryMethodId: number;
      readonly price: number;
      readonly pickupLocationData: PickupLocationValues | undefined;
    }
  | { readonly kind: 'delivery'; readonly deliveryMethodId: number }
  | null;

/**
 * `_apply_pending_cac_selection` (sale_order.py:169-183): applies an in-store
 * selection with the website's in-store method, or a delivery selection only
 * when that method is available for the order. The writes are the caller's.
 */
export function planPendingCacSelection(input: {
  readonly selection: PendingCacSelection;
  readonly inStoreDeliveryMethod: { readonly id: number; readonly productListPrice: number } | null;
  readonly deliveryMethodIds: readonly number[];
}): PendingCacSelectionPlan {
  if (input.selection.type === 'in_store') {
    if (!input.inStoreDeliveryMethod) {
      return null;
    }
    return {
      kind: 'in_store',
      deliveryMethodId: input.inStoreDeliveryMethod.id,
      price: input.inStoreDeliveryMethod.productListPrice,
      pickupLocationData: input.selection.pickup_location_data,
    };
  }
  if (input.selection.type === 'delivery') {
    const deliveryMethodId = input.selection.dm_id;
    if (deliveryMethodId != null && input.deliveryMethodIds.includes(deliveryMethodId)) {
      return { kind: 'delivery', deliveryMethodId };
    }
  }
  return null;
}
