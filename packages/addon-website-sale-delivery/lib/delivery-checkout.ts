// Delivery values and checks of the website checkout controllers.
// Odoo 20 sources:
//   odoo-old/addons/website_sale/controllers/delivery.py:20-132
//   odoo-old/addons/website_sale/controllers/main.py:1201-1263

export const EMPTY_CART_ERROR = 'Your cart is empty.';
export const DELIVERY_METHOD_NOT_COMPATIBLE_ERROR =
  'It seems that a delivery method is not compatible with your address. Please refresh the page and try again.';
export const CHANGE_DELIVERY_METHOD_ERROR =
  "It seems that there is already a transaction for your order; you can't change the delivery method anymore.";

/** Transaction states that still allow a delivery method change (delivery.py:50). */
export const OPEN_TRANSACTION_STATES: readonly string[] = ['draft', 'cancel', 'error'];

/** shop_set_delivery_method guard (controllers/delivery.py:44-59). */
export function checkCanChangeDeliveryMethod(input: {
  readonly deliveryMethodId: number;
  readonly currentCarrierId?: number | false | null;
  readonly availableMethodIds: readonly number[];
  readonly transactionStates: readonly string[];
}): { readonly canChange: boolean; readonly error?: string } {
  if (
    !input.availableMethodIds.includes(input.deliveryMethodId) ||
    input.deliveryMethodId === input.currentCarrierId
  ) {
    return { canChange: false };
  }
  const hasBlockingTransaction = input.transactionStates.some(
    (state) => !OPEN_TRANSACTION_STATES.includes(state),
  );
  return hasBlockingTransaction
    ? { canChange: false, error: CHANGE_DELIVERY_METHOD_ERROR }
    : { canChange: true };
}

/** shop_get_delivery_rate guards (controllers/delivery.py:108-117). */
export function checkDeliveryRateRequest(input: {
  readonly cartExists: boolean;
  readonly deliveryMethodId: number;
  readonly availableMethodIds: readonly number[];
}): string | null {
  if (!input.cartExists) return EMPTY_CART_ERROR;
  if (!input.availableMethodIds.includes(input.deliveryMethodId)) {
    return DELIVERY_METHOD_NOT_COMPATIBLE_ERROR;
  }
  return null;
}

/** /shop/checkout: delivery is only needed for deliverable products (main.py:1222-1225). */
export function canSkipDeliveryStep(hasDeliverableProducts: boolean): boolean {
  return !hasDeliverableProducts;
}

/**
 * /shop/checkout: whether the preferred method's rate must be applied
 * (main.py:1226-1235). `ratePrice` is only read once the rate succeeded.
 */
export function shouldRefreshDeliveryMethodOnCheckout(input: {
  readonly carrierId?: number | false | null;
  readonly rateSuccess: boolean;
  readonly amountDelivery: number;
  readonly ratePrice: number;
}): boolean {
  return !input.carrierId || !input.rateSuccess || input.amountDelivery !== input.ratePrice;
}

/** The delivery form values (controllers/delivery.py:20-27). */
export function getDeliveryFormValues(input: {
  readonly deliveryMethodIds: readonly number[];
  readonly selectedDeliveryMethodId?: number | false | null;
}): { readonly delivery_methods: readonly number[]; readonly selected_dm_id: number | false } {
  return {
    delivery_methods: input.deliveryMethodIds,
    selected_dm_id: input.selectedDeliveryMethodId || false,
  };
}

/** _prepare_checkout_page_values use_delivery_as_billing (main.py:1256-1258). */
export function useDeliveryAsBilling(partnerShippingId: number, partnerInvoiceId: number): boolean {
  return partnerShippingId === partnerInvoiceId;
}
