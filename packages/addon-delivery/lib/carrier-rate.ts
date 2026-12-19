// Pure ports of delivery.carrier rate results, display and fixed price.
// Source: odoo-old/addons/delivery/models/delivery_carrier.py (pinned
// 67611077d3ee):
//   rate_shipment              :402-453
//   _compute_fixed_price       :492-495
//   _set_product_fixed_price   :497-499
//   fixed_rate_shipment        :501-517
//   base_on_rule_rate_shipment :519-548
//   _compute_display_name      :632-654
//   _compute_delivery_cost     :656-680
// Provider methods, currency records and recordset writes are the caller's.

import { roundCurrency } from '@odoo/pkg-currency';

import { applyCarrierMargins, convertCarrierCurrency } from './carrier-price';
import type { ConvertCurrency } from './carrier-price';
import { formatPythonFloat2 } from './python-format';

/** Odoo's rate_shipment result dict, after a provider computed the price. */
export interface ShipmentRateValues {
  readonly success: boolean;
  readonly price: number;
  readonly error_message?: string | false;
  readonly warning_message?: string | false;
  readonly carrier_price?: number;
  readonly no_rate?: boolean;
}

/**
 * rate_shipment (:402-453): the generic provider pipeline. `rateShipment` is
 * the provider's `<delivery_type>_rate_shipment` when it exists; the
 * tax-included unit price is addon-product's gap and comes as a callback.
 * The free-over rule zeroes the price and warns, except for rule-based
 * carriers.
 */
export function planRateShipment(input: {
  readonly deliveryType: string | false | null;
  readonly rateShipment?: (() => ShipmentRateValues) | null;
  readonly margin: number;
  readonly fixedMargin: number;
  readonly freeOver?: boolean;
  readonly amount?: number;
  readonly orderCurrencyRounding: number;
  readonly orderCurrencyId: bigint;
  readonly companyCurrencyId: bigint;
  readonly convert: ConvertCurrency;
  readonly amountTotalWithoutDelivery: number;
  /** product._get_tax_included_unit_price(...) and the fiscal position. */
  readonly computeTaxIncludedPrice: (price: number) => number;
}): ShipmentRateValues {
  if (!input.rateShipment) {
    return {
      success: false,
      price: 0.0,
      error_message: 'Error: this delivery method is not available.',
      warning_message: false,
    };
  }
  const values = { ...input.rateShipment() };
  const fixedMarginInSaleCurrency =
    input.deliveryType === 'fixed'
      ? input.fixedMargin
      : convertCarrierCurrency({
          price: input.fixedMargin,
          companyCurrencyId: input.companyCurrencyId,
          orderCurrencyId: input.orderCurrencyId,
          conversion: 'company_to_pricelist',
          convert: input.convert,
        });
  const price = roundCurrency(
    applyCarrierMargins({
      deliveryType: input.deliveryType,
      price: input.computeTaxIncludedPrice(values.price),
      margin: input.margin,
      fixedMargin: input.fixedMargin,
      fixedMarginInSaleCurrency,
    }),
    input.orderCurrencyRounding,
  );
  const amount = input.amount ?? 0;
  const amountWithoutDeliveryInCompanyCurrency = convertCarrierCurrency({
    price: input.amountTotalWithoutDelivery,
    companyCurrencyId: input.companyCurrencyId,
    orderCurrencyId: input.orderCurrencyId,
    conversion: 'pricelist_to_company',
    convert: input.convert,
  });
  let finalPrice = price;
  let warningMessage = values.warning_message ?? false;
  if (
    values.success &&
    input.freeOver &&
    input.deliveryType !== 'base_on_rule' &&
    amountWithoutDeliveryInCompanyCurrency >= amount
  ) {
    warningMessage = `The shipping is free since the order amount exceeds ${formatPythonFloat2(amount)}.`;
    finalPrice = 0.0;
  }
  return { ...values, price: finalPrice, carrier_price: price, warning_message: warningMessage };
}

/** fixed_rate_shipment (:501-517): the address must match; the pricelist price is the caller's. */
export function computeFixedRateShipment(input: {
  readonly addressMatched: boolean;
  readonly price: number;
}): ShipmentRateValues {
  if (!input.addressMatched) {
    return {
      success: false,
      price: 0.0,
      error_message: 'Error: this delivery method is not available for this address.',
      warning_message: false,
    };
  }
  return { success: true, price: input.price, error_message: false, warning_message: false };
}

/** The message of a caught UserError (Odoo reads e.args[0]). */
function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

/**
 * base_on_rule_rate_shipment (:519-548): the address must match, a rule must
 * price the order, and the price is converted from the company to the order
 * currency. A pricing error becomes an error dict, as Odoo catches UserError.
 */
export function computeBaseOnRuleRateShipment(input: {
  readonly addressMatched: boolean;
  readonly getPrice: () => number;
  readonly companyCurrencyId: bigint;
  readonly orderCurrencyId: bigint;
  readonly convert: ConvertCurrency;
}): ShipmentRateValues {
  if (!input.addressMatched) {
    return {
      success: false,
      price: 0.0,
      error_message: 'Error: this delivery method is not available for this address.',
      warning_message: false,
    };
  }
  let priceUnit: number;
  try {
    priceUnit = input.getPrice();
  } catch (error) {
    return {
      success: false,
      price: 0.0,
      error_message: errorMessage(error),
      warning_message: false,
    };
  }
  priceUnit = convertCarrierCurrency({
    price: priceUnit,
    companyCurrencyId: input.companyCurrencyId,
    orderCurrencyId: input.orderCurrencyId,
    conversion: 'company_to_pricelist',
    convert: input.convert,
  });
  return { success: true, price: priceUnit, error_message: false, warning_message: false };
}

interface DumpedCarrierPrice {
  readonly display_price?: number;
}

function parseCarrierPrices(dumped: string): Record<string, DumpedCarrierPrice> {
  return JSON.parse(dumped) as Record<string, DumpedCarrierPrice>;
}

/**
 * _compute_delivery_cost (:656-680): no dumped prices gives null; a carrier
 * without a delivery currency keeps its previous value (undefined here); a
 * missing entry is 0.0.
 */
export function computeDeliveryCost(input: {
  readonly carrierPricesDumped: string | false | null | undefined;
  readonly carrierId: bigint;
  readonly hasDeliveryCurrency: boolean;
}): number | null | undefined {
  if (!input.carrierPricesDumped) return null;
  const carrierPrices = parseCarrierPrices(input.carrierPricesDumped);
  if (!input.hasDeliveryCurrency) return undefined;
  const deliveryVals = carrierPrices[String(input.carrierId)] ?? {};
  return deliveryVals.display_price ?? 0.0;
}

/**
 * _compute_display_name (:632-654): with both context values, a delivery
 * currency and a display price, the name gets "\t--formatted--" appended;
 * otherwise it is unchanged. `formatPrice` is res.currency.format.
 */
export function computeCarrierDisplayName(input: {
  readonly displayName: string;
  readonly carrierId: bigint;
  readonly carrierPricesDumped: string | false | null | undefined;
  readonly formattedDisplayName: string | false | null | undefined;
  readonly hasDeliveryCurrency: boolean;
  readonly formatPrice: (price: number) => string;
}): string {
  if (!input.formattedDisplayName || !input.carrierPricesDumped) return input.displayName;
  const carrierPrices = parseCarrierPrices(input.carrierPricesDumped);
  if (!input.hasDeliveryCurrency) return input.displayName;
  const deliveryVals = carrierPrices[String(input.carrierId)] ?? {};
  if (deliveryVals.display_price === undefined) return input.displayName;
  return `${input.displayName}\t--${input.formatPrice(deliveryVals.display_price)}--`;
}

/** _compute_fixed_price (:492-495): the carrier product's list price. */
export function computeFixedPrice(productListPrice: number): number {
  return productListPrice;
}

/** _set_product_fixed_price (:497-499): the inverse write, planned as a value. */
export function setProductFixedPrice(fixedPrice: number): number {
  return fixedPrice;
}
