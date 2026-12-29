// Pure ports of the stock_delivery delivery request value objects.
// Source: odoo-old/addons/stock_delivery/models/delivery_request_objects.py
// (pinned 67611077d3ee), lines cited per function.
// The values are plain data: the record behind an id, the currency and the
// provider-specific serialization stay with the caller.

export interface DeliveryCommodity {
  readonly productId: bigint;
  /** amount: the rounded quantity sent to the provider. */
  readonly qty: number;
  /** real_qty: the unrounded quantity, or amount when none was given. */
  readonly realQty: number;
  /** Based on company currency. */
  readonly monetaryValue: number;
  readonly countryOfOrigin: string | null;
}

export interface DeliveryCommodityInput {
  readonly productId: bigint;
  readonly amount: number;
  readonly monetaryValue: number;
  readonly countryOfOrigin: string | null;
  /** Defaults to 0.0 like the Odoo constructor. */
  readonly unroundedQuantity?: number;
}

/**
 * DeliveryCommodity.__init__ (:24-31): the rounded amount is kept as qty, and
 * real_qty falls back to it when no unrounded quantity was given
 * (`unrounded_quantity or amount`).
 */
export function buildDeliveryCommodity(input: DeliveryCommodityInput): DeliveryCommodity {
  return {
    productId: input.productId,
    qty: input.amount,
    realQty: input.unroundedQuantity || input.amount,
    monetaryValue: input.monetaryValue,
    countryOfOrigin: input.countryOfOrigin,
  };
}

export interface PackageTypeDimensions {
  readonly packagingLength: number;
  readonly width: number;
  readonly height: number;
  /** shipper_package_code; null is Odoo False. */
  readonly shipperPackageCode: string | null;
}

export interface DeliveryPackage {
  readonly pickingId: bigint | null;
  readonly orderId: bigint | null;
  readonly companyId: bigint | null;
  readonly commodities: readonly DeliveryCommodity[];
  readonly weight: number;
  readonly dimension: {
    readonly length: number;
    readonly width: number;
    readonly height: number;
  };
  readonly packagingType: string | null;
  readonly name: string | null;
  readonly totalCost: number;
  readonly currencyId: bigint | null;
}

export interface DeliveryPackageInput {
  readonly commodities?: readonly DeliveryCommodity[] | null;
  readonly weight: number;
  readonly packageType: PackageTypeDimensions;
  readonly name?: string | null;
  readonly totalCost?: number;
  readonly currencyId?: bigint | null;
  readonly pickingId?: bigint | null;
  readonly orderId?: bigint | null;
  /** order.company_id when orderId is set. */
  readonly orderCompanyId?: bigint | null;
  /** picking.company_id when pickingId is set. */
  readonly pickingCompanyId?: bigint | null;
}

/**
 * DeliveryPackage.__init__ (:3-22): the company is the order's, else the
 * picking's (`order and order.company_id or picking and picking.company_id`),
 * the dimensions come from the package type and an unset commodity list is
 * empty.
 */
export function buildDeliveryPackage(input: DeliveryPackageInput): DeliveryPackage {
  const companyId = input.orderId
    ? (input.orderCompanyId ?? (input.pickingId ? (input.pickingCompanyId ?? null) : null))
    : input.pickingId
      ? (input.pickingCompanyId ?? null)
      : null;
  return {
    pickingId: input.pickingId ?? null,
    orderId: input.orderId ?? null,
    companyId,
    commodities: input.commodities ?? [],
    weight: input.weight,
    dimension: {
      length: input.packageType.packagingLength,
      width: input.packageType.width,
      height: input.packageType.height,
    },
    packagingType: input.packageType.shipperPackageCode || null,
    name: input.name ?? null,
    totalCost: input.totalCost ?? 0,
    currencyId: input.currencyId ?? null,
  };
}
