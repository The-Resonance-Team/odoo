// Cart readiness and quantity decisions of the shop checkout.
// Odoo 20 sources:
// odoo-old/addons/website_sale/models/sale_order.py:1125-1600
// odoo-old/addons/website_sale/models/sale_order_line.py:171-263

import { addCheckoutAlert } from './checkout-alerts';
import type { CheckoutAlert } from './checkout-alerts';

/** One cart line with the values the readiness checks read. */
export interface CartLineFacts {
  readonly id: number;
  readonly productId?: number | false | null;
  readonly isDelivery: boolean;
  /** sale.order.line._is_sellable. */
  readonly isSellable: boolean;
  /** _check_validity raised a UserError. */
  readonly validityThrows: boolean;
  readonly isDonation?: boolean;
  readonly priceTotal: number;
  readonly priceSubtotal?: number;
  readonly productUomQty: number;
  /** Conversion factor of the line UoM into the product UoM. */
  readonly uomFactorToProductUom?: number;
  /** _check_availability returned true. */
  readonly availabilityOk: boolean;
  readonly availabilityWarning?: string;
  /** _check_minimum_qty returned true. */
  readonly minimumQtyOk: boolean;
  readonly minimumQtyWarning?: string;
}

/** The cart values shared by the readiness checks. */
export interface CartFacts {
  readonly lines: readonly CartLineFacts[];
  readonly websitePreventSale: boolean;
  readonly hasDeliverableProducts: boolean;
  readonly carrierId?: number | false | null;
  readonly deliveryMethodIds: readonly number[];
}

/** An alert attached to one line rather than to the order. */
export interface CartLineAlert extends CheckoutAlert {
  readonly lineId: number;
}

/** The alerts a readiness check produced. */
export interface CartCheckResult {
  readonly ready: boolean;
  readonly alerts: readonly CheckoutAlert[];
  readonly lineAlerts: readonly CartLineAlert[];
}

/** Order-level message for prevented products (sale_order.py:1290-1297). */
export const PREVENTED_SALE_ORDER_ALERT =
  'Some products in your cart are not available for purchase in your country. Please remove them or contact us.';
/** Line-level message for a prevented product (sale_order.py:1293-1296). */
export const PREVENTED_SALE_LINE_ALERT =
  'This product is not available for purchase in your country.';
/** sale_order.py:1310-1312. */
export const NO_STOCK_ALERT =
  'Unfortunately, there is no longer enough stock to fulfill your order.';
/** sale_order.py:1319-1323. */
export const MINIMUM_QTY_ALERT =
  "Some products don't meet the minimum quantity required to be purchased.";
/** sale_order.py:1351-1352. */
export const NO_DELIVERY_METHOD_ALERT = 'No delivery method is selected.';
/** sale_order.py:1356-1360. */
export const DELIVERY_METHOD_UNAVAILABLE_ALERT =
  'Unfortunately, the delivery method that you selected is no longer available. Please update your choice. We apologize for any inconvenience.';
/** sale_order.py:1396-1399. */
export const COMMITMENT_DATE_UNAVAILABLE_MULTIPLE =
  'The selected delivery date was no longer available. Please pick another delivery date.';
/** sale_order.py:1401-1404. */
export const COMMITMENT_DATE_UNAVAILABLE_SINGLE =
  'The estimated delivery date was no longer possible. We apologize for any inconvenience.';

const emptyResult = (): CartCheckResult => ({ ready: true, alerts: [], lineAlerts: [] });
const blockedResult = (
  alerts: readonly CheckoutAlert[],
  lineAlerts: readonly CartLineAlert[] = [],
): CartCheckResult => ({ ready: false, alerts, lineAlerts });

/** `_is_anonymous_cart` (sale_order.py:1257-1266). */
export function isAnonymousCart(orderPartnerId: number, websiteUserPartnerId: number): boolean {
  return orderPartnerId === websiteUserPartnerId;
}

/** `_has_deliverable_products` (sale_order.py:1125-1132). */
export function hasDeliverableProducts(
  lineProductIds: readonly (number | false | null | undefined)[],
  onlyServices: boolean,
): boolean {
  return lineProductIds.some(Boolean) && !onlyServices;
}

/** `_get_prevented_sale_lines` (sale_order.py:1365-1380). */
export function getPreventedSaleLines(input: {
  readonly lines: readonly CartLineFacts[];
  readonly websitePreventSale: boolean;
}): CartLineFacts[] {
  if (!input.websitePreventSale) return [];
  return input.lines.filter((line) => line.isSellable && line.validityThrows);
}

/** `_is_cart_ready_for_checkout` (sale_order.py:1277-1325). */
export function isCartReadyForCheckout(cart: CartFacts): CartCheckResult {
  const prevented = getPreventedSaleLines(cart);
  if (prevented.length) {
    return blockedResult(
      addCheckoutAlert([], 'danger', PREVENTED_SALE_ORDER_ALERT, { blocking: true }),
      prevented.map((line) => ({
        lineId: line.id,
        level: 'danger',
        message: PREVENTED_SALE_LINE_ALERT,
      })),
    );
  }

  if (!cart.hasDeliverableProducts) {
    return {
      ...emptyResult(),
      ready: cart.lines.some((line) => !line.isDelivery),
    };
  }

  const unavailable = cart.lines.filter((line) => !line.availabilityOk);
  if (unavailable.length) {
    return blockedResult(
      addCheckoutAlert([], 'warning', NO_STOCK_ALERT),
      unavailable.flatMap((line) =>
        line.availabilityWarning
          ? [{ lineId: line.id, level: 'warning' as const, message: line.availabilityWarning }]
          : [],
      ),
    );
  }

  const belowMinimum = cart.lines.filter((line) => !line.minimumQtyOk);
  if (belowMinimum.length) {
    return blockedResult(
      addCheckoutAlert([], 'warning', MINIMUM_QTY_ALERT),
      belowMinimum.flatMap((line) =>
        line.minimumQtyWarning
          ? [{ lineId: line.id, level: 'warning' as const, message: line.minimumQtyWarning }]
          : [],
      ),
    );
  }

  return emptyResult();
}

/** `_is_cart_ready_for_delivery` (sale_order.py:1348-1363). */
export function isCartReadyForDelivery(cart: CartFacts): CartCheckResult {
  if (!cart.carrierId) {
    return blockedResult(
      addCheckoutAlert([], 'danger', NO_DELIVERY_METHOD_ALERT, { blocking: true }),
    );
  }
  if (!cart.deliveryMethodIds.includes(cart.carrierId)) {
    return blockedResult(
      addCheckoutAlert([], 'danger', DELIVERY_METHOD_UNAVAILABLE_ALERT, { blocking: true }),
    );
  }
  return emptyResult();
}

/** `_is_cart_ready_for_payment` (sale_order.py:1327-1346). */
export function isCartReadyForPayment(cart: CartFacts): CartCheckResult {
  return cart.hasDeliverableProducts ? isCartReadyForDelivery(cart) : emptyResult();
}

/** Outcome of `_is_commitment_date_valid` (sale_order.py:1382-1409). */
export interface CommitmentDateCheck {
  readonly valid: boolean;
  /** The date Odoo writes back when the old one is gone. */
  readonly commitmentDate?: string;
  readonly alert?: CheckoutAlert;
}

/** `_is_commitment_date_valid` (sale_order.py:1382-1409). */
export function isCommitmentDateValid(input: {
  readonly commitmentDate?: Date | string | false | null;
  readonly allowedDates: readonly string[];
}): CommitmentDateCheck {
  const currentIsoDate = input.commitmentDate
    ? (input.commitmentDate instanceof Date
        ? input.commitmentDate.toISOString()
        : input.commitmentDate
      ).slice(0, 10)
    : undefined;
  if (
    input.allowedDates.length === 0 ||
    (currentIsoDate && input.allowedDates.includes(currentIsoDate))
  ) {
    return { valid: true };
  }
  return {
    valid: false,
    commitmentDate: input.allowedDates[0],
    alert: {
      level: 'danger',
      blocking: true,
      message:
        input.allowedDates.length > 1
          ? COMMITMENT_DATE_UNAVAILABLE_MULTIPLE
          : COMMITMENT_DATE_UNAVAILABLE_SINGLE,
    },
  };
}

/** `_get_cart_qty` (sale_order.py:1522-1541): the product quantity in the cart, in the product UoM. */
export function getCartQuantity(input: {
  readonly orderExists: boolean;
  readonly lines: readonly Pick<
    CartLineFacts,
    'id' | 'productId' | 'productUomQty' | 'uomFactorToProductUom'
  >[];
  readonly productId: number;
  readonly excludeLineId?: number;
  readonly convertQuantity: (quantity: number, factorToProductUom?: number) => number;
}): number {
  if (!input.orderExists) return 0;
  return input.lines
    .filter((line) => line.productId === input.productId && line.id !== input.excludeLineId)
    .reduce(
      (quantity, line) =>
        quantity + input.convertQuantity(line.productUomQty, line.uomFactorToProductUom),
      0,
    );
}

/** Odoo `float_round(..., precision_digits=0, rounding_method="UP")`: away from zero. */
export function roundUpAwayFromZero(value: number): number {
  if (value === 0) return 0;
  const epsilon = 2 ** (Math.log2(Math.abs(value)) - 50);
  return Math.trunc(value + Math.sign(value) * (1 - epsilon));
}

/** `_get_remaining_minimum_qty` (sale_order.py:1546-1563). */
export function getRemainingMinimumQty(input: {
  readonly minimumQuantity: number;
  readonly cartQuantity: number;
  readonly uomIsProductUom: boolean;
  readonly convertToUom?: (quantity: number) => number;
}): number {
  if (!input.minimumQuantity) return 0;
  let remaining = Math.max(input.minimumQuantity - input.cartQuantity, 0);
  if (!input.uomIsProductUom && input.convertToUom) remaining = input.convertToUom(remaining);
  return roundUpAwayFromZero(remaining);
}

/** `_all_product_available` (sale_order.py:1565-1569). */
export function allProductAvailable(
  lines: readonly Pick<CartLineFacts, 'productId'>[],
  isSoldOut: (productId: number) => boolean,
): boolean {
  return !lines.some((line) => (line.productId ? isSoldOut(line.productId) : false));
}

/** `_get_preferred_delivery_method` (sale_order.py:1141-1163). */
export function getPreferredDeliveryMethod(input: {
  readonly carrierId?: number | false | null;
  readonly availableMethodIds: readonly number[];
  readonly partnerShippingCarrierId?: number | false | null;
}): number | false | null | undefined {
  let method = input.carrierId;
  if (input.availableMethodIds.length > 0 && !input.availableMethodIds.includes(method as number)) {
    method =
      input.partnerShippingCarrierId &&
      input.availableMethodIds.includes(input.partnerShippingCarrierId)
        ? input.partnerShippingCarrierId
        : input.availableMethodIds[0];
  }
  return method;
}

/** `_get_non_delivery_lines` (sale_order.py:282-284). */
export function getNonDeliveryLines<T extends { readonly isDelivery: boolean }>(
  lines: readonly T[],
): T[] {
  return lines.filter((line) => !line.isDelivery);
}

/** `_get_update_prices_lines` (sale_order.py:286-288): donation lines keep their price. */
export function getUpdatePricesLines<T extends { readonly isDonation?: boolean }>(
  lines: readonly T[],
): T[] {
  return lines.filter((line) => !line.isDonation);
}

/** `_get_amount_total_excluding_delivery` (sale_order.py:290-291). */
export function getAmountTotalExcludingDelivery(lines: readonly CartLineFacts[]): number {
  return getNonDeliveryLines(lines).reduce((total, line) => total + line.priceTotal, 0);
}
