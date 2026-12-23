// Pure port of the Gelato delivery decisions of delivery.carrier
// (odoo-old/addons/sale_gelato/models/delivery_carrier.py).
// The ORM, the API request and the company API key stay with the caller.

import { validateGelatoAddress, type GelatoAddress } from './address';
import { GELATO_DELIVERY_TYPE } from './constants';
import type { GelatoAddressPayload, GelatoItemPayload } from './types';

/** A delivery method as the carrier filters read it. */
export interface CarrierLike {
  readonly id: number;
  readonly deliveryType: string;
}

/**
 * `_is_available_for_order` (delivery_carrier.py:24-38): Gelato carriers are
 * only for Gelato orders and regular carriers only for regular orders;
 * otherwise the inherited availability decides.
 */
export function isCarrierAvailableForOrder(input: {
  readonly hasGelatoProduct: boolean;
  readonly deliveryType: string;
  readonly superAvailable?: boolean;
}): boolean {
  const isGelatoDelivery = input.deliveryType === GELATO_DELIVERY_TYPE;
  if (input.hasGelatoProduct !== isGelatoDelivery) return false;
  return input.superAvailable ?? true;
}

/** The `UserError` of `available_carriers` for any other source model. */
export class InvalidGelatoSourceError extends Error {
  constructor() {
    super('Invalid source document type');
    this.name = 'InvalidGelatoSourceError';
  }
}

/** The source scan of `available_carriers` (delivery_carrier.py:49-55). */
export function isGelatoOrderSource(input: {
  readonly sourceModel: string;
  readonly productGelatoUids: readonly (string | null | undefined)[];
}): boolean {
  if (input.sourceModel !== 'sale.order' && input.sourceModel !== 'stock.picking') {
    throw new InvalidGelatoSourceError();
  }
  return input.productGelatoUids.some((uid) => Boolean(uid));
}

/** The carrier filter of `available_carriers` (delivery_carrier.py:56-58). */
export function filterCarriersForOrder<T extends CarrierLike>(
  carriers: readonly T[],
  hasGelatoProduct: boolean,
): T[] {
  return carriers.filter((carrier) =>
    hasGelatoProduct
      ? carrier.deliveryType === GELATO_DELIVERY_TYPE
      : carrier.deliveryType !== GELATO_DELIVERY_TYPE,
  );
}

export interface GelatoShipmentMethod {
  readonly price: number;
  readonly type: string;
}

export interface GelatoQuote {
  readonly shipmentMethods: readonly GelatoShipmentMethod[];
}

export type GelatoShippingRate =
  | { readonly success: true; readonly price: number }
  | { readonly success: false; readonly price: 0; readonly error_message: string };

export const GELATO_DELIVERY_METHOD_UNAVAILABLE_MESSAGE =
  'The delivery method is not available for this order.';

/** The quote aggregation of `gelato_rate_shipment` (delivery_carrier.py:88-107). */
export function computeGelatoShippingRate(
  quotes: readonly GelatoQuote[],
  serviceType: string,
): GelatoShippingRate {
  let totalDeliveryPrice = 0;
  for (const quote of quotes) {
    const matchingPrices = quote.shipmentMethods
      .filter((method) => method.type === serviceType)
      .map((method) => method.price);
    if (matchingPrices.length === 0) {
      return {
        success: false,
        price: 0,
        error_message: GELATO_DELIVERY_METHOD_UNAVAILABLE_MESSAGE,
      };
    }
    totalDeliveryPrice += Math.min(...matchingPrices);
  }
  return { success: true, price: totalDeliveryPrice };
}

export type GelatoRateShipmentInput = {
  readonly address: GelatoAddress;
  readonly serviceType: string;
} & ({ readonly apiError: string } | { readonly quotes: readonly GelatoQuote[] });

/**
 * The decision chain of `gelato_rate_shipment` (delivery_carrier.py:60-109):
 * address validation, then the API error, then the cheapest matching quote.
 */
export function computeGelatoRateShipment(input: GelatoRateShipmentInput): GelatoShippingRate {
  const addressError = validateGelatoAddress(input.address);
  if (addressError) return { success: false, price: 0, error_message: addressError };
  if ('apiError' in input) return { success: false, price: 0, error_message: input.apiError };
  return computeGelatoShippingRate(input.quotes, input.serviceType);
}

/** The quote payload of `gelato_rate_shipment` (delivery_carrier.py:75-84). */
export interface GelatoQuotePayload {
  readonly orderReferenceId: number;
  readonly customerReferenceId: string;
  readonly currency: string;
  readonly allowMultipleQuotes: 'true';
  readonly products: readonly GelatoItemPayload[];
  readonly recipient: GelatoAddressPayload;
}

export function buildGelatoQuotePayload(input: {
  readonly orderId: number;
  readonly partnerId: number;
  readonly currency: string;
  readonly products: readonly GelatoItemPayload[];
  readonly recipient: GelatoAddressPayload;
}): GelatoQuotePayload {
  return {
    orderReferenceId: input.orderId,
    customerReferenceId: `Odoo Partner #${input.partnerId}`,
    currency: input.currency,
    allowMultipleQuotes: 'true',
    products: input.products,
    recipient: input.recipient,
  };
}
