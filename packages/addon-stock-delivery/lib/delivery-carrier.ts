// Pure ports of the stock_delivery delivery.carrier helpers.
// Source: odoo-old/addons/stock_delivery/models/delivery_carrier.py (pinned
// 67611077d3ee), lines cited per function.
// The carrier records, the provider API calls, UoM conversion, currency
// conversion and the ORM stay with the caller.

import { floatRound } from '@odoo/addon-uom';

import {
  buildDeliveryCommodity,
  buildDeliveryPackage,
  type DeliveryCommodity,
  type DeliveryPackage,
  type PackageTypeDimensions,
} from './delivery-request';

/** An unset numeric value, Odoo False, is null here. */
export interface PackageTypeForPacking extends PackageTypeDimensions {
  readonly baseWeight: number;
  readonly maxWeight: number;
}

/**
 * `_get_packages_from_order` (:131-140) package split: with a max weight the
 * total is cut into full packages of max weight plus a remainder, and a zero
 * max weight falls back to the whole weight plus one so everything fits in a
 * single package.
 */
export function computePackageWeights(totalWeight: number, maxWeight: number): number[] {
  const effectiveMaxWeight = maxWeight || totalWeight + 1;
  const fullPackages = Math.trunc(totalWeight / effectiveMaxWeight);
  const lastPackageWeight = totalWeight % effectiveMaxWeight;
  const weights: number[] = Array.from({ length: fullPackages }, () => effectiveMaxWeight);
  if (lastPackageWeight) weights.push(lastPackageWeight);
  return weights;
}

export type PackagesPlan =
  | { readonly kind: 'packages'; readonly packages: readonly DeliveryPackage[] }
  | { readonly kind: 'error'; readonly code: 'zeroWeight' };

export interface OrderPackagesInput {
  /** Sum of the non-delivery, non-section order line costs in company currency. */
  readonly totalCost: number;
  /** order._get_estimated_weight(). */
  readonly estimatedWeight: number;
  readonly defaultPackageType: PackageTypeForPacking;
  /** context order_weight; null when unset (Odoo False). */
  readonly orderWeight?: number | null;
  readonly commodities: readonly DeliveryCommodity[];
  readonly currencyId: bigint | null;
  readonly orderId: bigint | null;
  readonly companyId: bigint | null;
}

/**
 * `_get_packages_from_order` (:108-146): the total weight is the estimated
 * weight plus the package type base weight (overridden by the context
 * order_weight), a zero total is an error, the cost is split uniformly over
 * the packages and every commodity's value and quantity are split the same
 * way (quantity floor division, at least one).
 */
export function planPackagesFromOrder(input: OrderPackagesInput): PackagesPlan {
  const orderWeight = input.orderWeight || 0;
  const totalWeight = orderWeight || input.estimatedWeight + input.defaultPackageType.baseWeight;
  if (totalWeight === 0.0) return { kind: 'error', code: 'zeroWeight' };
  const packageWeights = computePackageWeights(totalWeight, input.defaultPackageType.maxWeight);
  const packageCount = packageWeights.length;
  const partialCost = input.totalCost / packageCount;
  const commodities = input.commodities.map((commodity) => ({
    ...commodity,
    monetaryValue: commodity.monetaryValue / packageCount,
    qty: Math.max(1, Math.floor(commodity.qty / packageCount)),
  }));
  return {
    kind: 'packages',
    packages: packageWeights.map((weight) =>
      buildDeliveryPackage({
        commodities,
        weight,
        packageType: input.defaultPackageType,
        totalCost: partialCost,
        currencyId: input.currencyId,
        orderId: input.orderId,
        orderCompanyId: input.companyId,
      }),
    ),
  };
}

export interface PickingPackageSource {
  readonly name: string;
  readonly packageType: PackageTypeDimensions;
  /** package.shipping_weight. */
  readonly shippingWeight: number;
  /** package.weight. */
  readonly weight: number;
  readonly commodities: readonly DeliveryCommodity[];
  readonly totalCost: number;
}

export interface PickingBulkSource {
  readonly weight: number;
  readonly commodities: readonly DeliveryCommodity[];
  readonly totalCost: number;
}

export interface PickingPackagesInput {
  readonly isReturnPicking: boolean;
  /** picking._get_estimated_weight(). */
  readonly estimatedWeight: number;
  readonly returnCommodities: readonly DeliveryCommodity[];
  readonly defaultPackageType: PackageTypeForPacking;
  /** One entry per result package of the picking's move lines. */
  readonly packages: readonly PickingPackageSource[];
  /** The bulk package, when the picking has a weight_bulk. */
  readonly bulk: PickingBulkSource | null;
  readonly currencyId: bigint | null;
  readonly pickingId: bigint | null;
}

/**
 * `_get_packages_from_picking` (:148-205): a return picking is one package of
 * the estimated weight plus the base weight; otherwise every result package
 * becomes a package (shipping weight, else weight) and the bulk content one
 * more, and a picking with neither raises the zero weight error.
 */
export function planPackagesFromPicking(input: PickingPackagesInput): PackagesPlan {
  if (input.isReturnPicking) {
    return {
      kind: 'packages',
      packages: [
        buildDeliveryPackage({
          commodities: input.returnCommodities,
          weight: input.estimatedWeight + input.defaultPackageType.baseWeight,
          packageType: input.defaultPackageType,
          currencyId: input.currencyId,
          pickingId: input.pickingId,
        }),
      ],
    };
  }
  const packages: DeliveryPackage[] = input.packages.map((source) =>
    buildDeliveryPackage({
      commodities: source.commodities,
      weight: source.shippingWeight || source.weight,
      packageType: source.packageType,
      name: source.name,
      totalCost: source.totalCost,
      currencyId: input.currencyId,
      pickingId: input.pickingId,
    }),
  );
  if (input.bulk) {
    packages.push(
      buildDeliveryPackage({
        commodities: input.bulk.commodities,
        weight: input.bulk.weight,
        packageType: input.defaultPackageType,
        name: 'Bulk Content',
        totalCost: input.bulk.totalCost,
        currencyId: input.currencyId,
        pickingId: input.pickingId,
      }),
    );
  } else if (packages.length === 0) {
    return { kind: 'error', code: 'zeroWeight' };
  }
  return { kind: 'packages', packages };
}

/**
 * `_get_commodities_from_order` (:207-222) and
 * `_get_commodities_from_stock_move_lines` (:224-239) quantity rounding:
 * `max(1, float_round(unit_quantity, precision_digits=0))`.
 */
export function computeCommodityQuantity(unitQuantity: number): number {
  return Math.max(1, floatRound(unitQuantity, { precisionDigits: 0 }));
}

/** `_get_commodities_from_stock_move_lines` (:237) unit price: total sale price over the rounded quantity. */
export function computeCommodityUnitPrice(totalSalePrice: number, roundedQty: number): number {
  return totalSalePrice / roundedQty;
}

export interface CommodityFromLineInput {
  readonly productId: bigint;
  /** The line quantity already converted to the product UoM. */
  readonly unitQuantity: number;
  readonly monetaryValue: number;
  readonly countryOfOrigin: string | null;
}

/**
 * The pure core shared by both commodity builders (:207-239): the rounded
 * quantity (at least one), the unrounded quantity kept as real_qty, and the
 * line's monetary value. UoM conversion and the country fallback are the
 * caller's.
 */
export function computeCommodityFromLine(input: CommodityFromLineInput): DeliveryCommodity {
  return buildDeliveryCommodity({
    productId: input.productId,
    amount: computeCommodityQuantity(input.unitQuantity),
    monetaryValue: input.monetaryValue,
    countryOfOrigin: input.countryOfOrigin,
    unroundedQuantity: input.unitQuantity,
  });
}

/**
 * `_product_price_to_company_currency` (:241-242) product-currency amount:
 * `quantity * product.standard_price`. The currency conversion to the company
 * currency stays with the caller.
 */
export function computeProductCost(quantity: number, standardPrice: number): number {
  return quantity * standardPrice;
}

/** `get_return_label_prefix` (:64-65). */
export function getReturnLabelPrefix(deliveryType: string): string {
  return `LabelReturn-${deliveryType}`;
}

/** `_get_delivery_label_prefix` (:67-68). */
export function getDeliveryLabelPrefix(deliveryType: string): string {
  return `LabelShipping-${deliveryType}`;
}

/** `_get_delivery_doc_prefix` (:70-71). */
export function getDeliveryDocPrefix(deliveryType: string): string {
  return `ShippingDoc-${deliveryType}`;
}

/**
 * The `hasattr(self, '%s_<suffix>' % delivery_type)` dispatch used by
 * `send_shipping` (:35-52), `get_tracking_link` (:73-83),
 * `cancel_shipment` (:85-92) and `_get_default_custom_package_code`
 * (:94-106): the provider method exists only when it is among the model's
 * methods.
 */
export function resolveCarrierMethod(
  deliveryType: string,
  suffix: string,
  availableMethods: readonly string[],
): string | null {
  const method = `${deliveryType}_${suffix}`;
  return availableMethods.includes(method) ? method : null;
}

/** `fixed_get_tracking_link` (:255-258) and `base_on_rule_get_tracking_link` (:277-280). */
export function computeFixedTrackingLink(
  trackingUrl: string | null,
  trackingRef: string | null,
): string | null {
  if (!trackingUrl || !trackingRef) return null;
  return trackingUrl.split('<shipmenttrackingnumber>').join(trackingRef);
}

export interface FixedShippingResult {
  readonly exactPrice: number;
  readonly trackingNumber: null;
}

/** `fixed_send_shipping` (:248-253): one result per picking with the fixed price. */
export function buildFixedShippingResults(fixedPrices: readonly number[]): FixedShippingResult[] {
  return fixedPrices.map((fixedPrice) => ({ exactPrice: fixedPrice, trackingNumber: null }));
}

export type BaseOnRuleShippingPlan =
  | { readonly kind: 'error'; readonly code: 'noMatchingRule' }
  | { readonly kind: 'result'; readonly exactPrice: number; readonly trackingNumber: null };

/**
 * `base_on_rule_send_shipping` (:267-275): no matching address rule is an
 * error, otherwise the sale order's available price, or zero without one.
 */
export function planBaseOnRuleShipping(input: {
  readonly hasMatchingCarrier: boolean;
  readonly hasSaleOrder: boolean;
  readonly availablePrice: number;
}): BaseOnRuleShippingPlan {
  if (!input.hasMatchingCarrier) return { kind: 'error', code: 'noMatchingRule' };
  return {
    kind: 'result',
    exactPrice: input.hasSaleOrder ? input.availablePrice : 0.0,
    trackingNumber: null,
  };
}
