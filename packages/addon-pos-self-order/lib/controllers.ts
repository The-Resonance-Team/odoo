// Pure controller authorization, access-token and helper decisions for the public
// /pos-self-order endpoints. HTTP handling, ORM calls, RPC and notifications stay out.
// Sources: odoo-old/addons/pos_self_order/controllers/orders.py.

/** `_verify_config_constraint` (orders.py:409-410). */
export function isInvalidSelfOrderConfig(
  config: { readonly mode: string } | null | undefined,
): boolean {
  return !config || (config.mode !== 'mobile' && config.mode !== 'kiosk');
}

/** `process_order` device-type equality (orders.py:32-33). */
export function isValidSelfOrderDeviceType(configMode: string, deviceType: string): boolean {
  return configMode === deviceType;
}

/** `_verify_pos_order` (orders.py:412-422). */
export function isPosOrderAuthorized(input: {
  readonly exists: boolean;
  readonly orderConfigId: number | null;
  readonly configId: number;
  readonly orderAccessToken: string | null | undefined;
  readonly suppliedAccessToken: string | null | undefined;
  readonly equal: (a: string, b: string) => boolean;
}): boolean {
  return Boolean(
    input.exists &&
    input.orderConfigId === input.configId &&
    input.orderAccessToken &&
    input.suppliedAccessToken &&
    input.equal(input.orderAccessToken, input.suppliedAccessToken),
  );
}

/** `_verify_authorization` table requirement (orders.py:424-444). */
export function isTableRequired(input: {
  readonly mode: string;
  readonly serviceMode: string;
  readonly hasTable: boolean;
  readonly usePresets: boolean;
  readonly presetServiceAt: string | null | undefined;
  readonly hasPreset: boolean;
}): boolean {
  if (input.hasTable) return false;
  if (input.mode === 'kiosk') return false;
  if (input.serviceMode !== 'table') return false;
  const isTakeaway = input.usePresets && input.hasPreset && input.presetServiceAt !== 'table';
  return !isTakeaway;
}

/** `_verify_dynamic_qr_order_authorization` error message (orders.py:446-454). */
export function dynamicQrAuthorizationError(input: {
  readonly orderUuid: string | null | undefined;
  readonly existingConfigId: number | null;
  readonly configId: number;
  readonly existingState: string | null;
  readonly existingAccessToken: string | null | undefined;
  readonly suppliedAccessToken: string | null | undefined;
  readonly equal: (a: string, b: string) => boolean;
}): string | null {
  if (!input.orderUuid || input.existingConfigId !== input.configId || !input.existingState) {
    return 'Self-order is disabled for this table; scan the QR code provided by the staff';
  }
  if (input.existingState !== 'draft') {
    return 'This order has already been paid; ask our staff for a new QR code';
  }
  if (
    !input.suppliedAccessToken ||
    !input.equal(input.existingAccessToken || '', input.suppliedAccessToken)
  ) {
    return 'Invalid order access token';
  }
  return null;
}

/** `_check_pos_order` duplicate-line/order tamper check (orders.py:278-284). */
export function orderPayloadTamperError(input: {
  readonly orderId: unknown;
  readonly orderUuid: unknown;
  readonly exists: boolean;
}): string | null {
  if (input.orderId && input.orderUuid && Number.isInteger(input.orderId) && !input.exists) {
    return "The order ID isn't linked to the order UUID. This is a sign of a tampered payload.";
  }
  return null;
}

/** `get_orders_by_access_token` domain decisions (orders.py:241-270). */
export function shouldIncludeTableDraftOrder(input: {
  readonly tableIdentifier: string | null | undefined;
  readonly hasTable: boolean;
  readonly serviceMode: string;
  readonly payAfter: string;
}): boolean {
  return Boolean(
    input.tableIdentifier &&
    input.hasTable &&
    input.serviceMode === 'table' &&
    input.payAfter === 'meal',
  );
}

export function deletedOrderTokens(
  requestedTokens: readonly string[],
  existingTokens: readonly string[],
): string[] {
  const existing = new Set(existingTokens);
  return [...new Set(requestedTokens)].filter((token) => !existing.has(token));
}

export function orderTokenNeedsRefresh(input: {
  readonly orderWriteDate?: string | null;
  readonly tokenWriteDate?: string | null;
  readonly orderState?: string | null;
  readonly tokenState?: string | null;
}): boolean {
  if (input.orderWriteDate && input.tokenWriteDate && input.orderWriteDate > input.tokenWriteDate) {
    return true;
  }
  return (input.orderState ?? null) !== (input.tokenState ?? null);
}

/** `pos_self_order_receipt` access preconditions (orders.py:294-302). */
export function isReceiptRequestAllowed(input: {
  readonly exists: boolean;
  readonly orderAccessToken: string | false | null | undefined;
  readonly state: string;
  readonly suppliedAccessToken: string | null | undefined;
  readonly equal: (a: string, b: string) => boolean;
}): boolean {
  if (!input.exists || !input.orderAccessToken) return false;
  if (!['paid', 'done', 'invoiced'].includes(input.state)) return false;
  if (!input.suppliedAccessToken) return false;
  return input.equal(input.orderAccessToken, input.suppliedAccessToken);
}

export const RECEIPT_CONTENT_SECURITY_POLICY =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:";

/** `_verify_authorization` dynamic QR table lookup (orders.py:431-435). */
export function isDynamicQrTableLookup(serviceMode: string): boolean {
  return serviceMode === 'dynamic_qr';
}

/** `_payment_request_from_kiosk` provider payment decision (pos_payment_method.py:8-14). */
export function kioskPaymentRequestSucceeds(input: {
  readonly hasPayment: boolean;
  readonly hasPaymentProvider: boolean;
  readonly anyPaymentUsesMethod: boolean;
}): boolean {
  return input.hasPayment && input.hasPaymentProvider && input.anyPaymentUsesMethod;
}

/** `pos_self_order_kiosk_payment_method_action` validation (orders.py:336-350). */
export function kioskPaymentMethodActionError(input: {
  readonly mode: string;
  readonly action: string;
  readonly allowedActions: readonly string[];
  readonly args: unknown;
  readonly paymentMethodExistsInConfig: boolean;
}): { readonly status: number; readonly message: string } | null {
  if (input.mode !== 'kiosk') return { status: 403, message: 'Method only allowed in kiosk mode' };
  if (Array.isArray(input.args) && Array.isArray(input.args[0])) {
    if (input.args[0].length !== 1) {
      return { status: 400, message: 'Only one payment method ID should be provided' };
    }
    if (!input.paymentMethodExistsInConfig) {
      return { status: 404, message: 'Payment method not found in config' };
    }
  }
  if (!input.allowedActions.includes(input.action)) {
    return {
      status: 403,
      message: `Method '${input.action}' is forbidden in the self order kiosk`,
    };
  }
  return null;
}

/** `change_printer_status` write decision (orders.py:364-368). */
export function printerStatusShouldChange(hasPaper: boolean, configHasPaper: boolean): boolean {
  return hasPaper !== configHasPaper;
}

/** `pos_self_order_change_receipt` printer/image decisions (orders.py:272-292). */
export function changeReceiptPrinterEligible(paperSize: string, htmls: unknown): boolean {
  const hasHtmls = Array.isArray(htmls) ? htmls.length > 0 : Boolean(htmls);
  return paperSize === '80' && hasHtmls;
}

export function changeReceiptImages(images: readonly (string | null | undefined)[]): string[] {
  return images.length > 0 && images.every(Boolean) ? (images as string[]) : [];
}

/** `pos_self_order_autocomplete_address` api-key guard (orders.py:381-395). */
export function autocompleteAddressResponse(hasApiKey: boolean, searchResult: unknown) {
  if (!hasApiKey) return { results: [] };
  return searchResult;
}
