/**
 * Razorpay self-order reference and signature helpers.
 *
 * Odoo 20 source: odoo-old/addons/pos_self_order_razorpay/models/pos_payment_method.py
 * (_razorpay_get_reference_id, _razorpay_sign_transaction).
 *
 * The reference binds a Razorpay terminal transaction to one POS order and its
 * amount. The signature binds the Razorpay p2p request id to that reference so a
 * status callback cannot be replayed against a different order/amount.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/** Scope passed to Odoo's hmac() for self-order Razorpay signatures. */
export const RAZORPAY_SELF_ORDER_HMAC_SCOPE = 'pos_self_order_razorpay';

/** Input for the deterministic reference id. */
export interface RazorpayReferenceInput {
  readonly configId: number | string;
  readonly orderUuid: string;
  readonly paymentMethodId: number | string;
  readonly currencyName: string;
  readonly amountTotal: number | string;
}

/**
 * `_razorpay_get_reference_id` (pos_payment_method.py:28-33): deterministic
 * reference binding a Razorpay transaction to an order and its amount.
 *
 * Format: sha1("{config_id}/{order.uuid}/{payment_method_id}/{currency_name}/{amount_total}")
 */
export function razorpayReferenceId(input: RazorpayReferenceInput): string {
  const reference = `${input.configId}/${input.orderUuid}/${input.paymentMethodId}/${input.currencyName}/${input.amountTotal}`;
  return createHash('sha1').update(reference).digest('hex');
}

/**
 * The message signed for a Razorpay status request (pos_payment_method.py:40-41).
 */
export function razorpaySignMessage(p2pRequestId: string, referenceId: string): string {
  return `${p2pRequestId}/${referenceId}`;
}

/**
 * Python-style repr of (scope, message) as Odoo's `hmac()` serializes it
 * (odoo/tools/misc.py hmac): `message = repr((scope, message))`.
 *
 * Only the simple string case needed by this addon is implemented; both inputs
 * are expected to be plain strings without control characters that would change
 * Python repr escaping.
 */
export function odooHmacPayload(scope: string, message: string): string {
  return `('${pythonReprString(scope)}', '${pythonReprString(message)}')`;
}

function pythonReprString(value: string): string {
  // Python repr() uses single quotes and escapes backslashes and single quotes.
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/**
 * Odoo-compatible HMAC-SHA256 hex digest.
 *
 * Mirrors `odoo.tools.misc.hmac(env, scope, message, hash_function=sha256)`:
 * the key is the database secret (injected by caller), the payload is
 * `repr((scope, message))` encoded as UTF-8.
 */
export function odooHmacSha256(
  secret: string | Uint8Array,
  scope: string,
  message: string,
): string {
  const key = typeof secret === 'string' ? Buffer.from(secret, 'utf8') : Buffer.from(secret);
  return createHmac('sha256', key).update(odooHmacPayload(scope, message), 'utf8').digest('hex');
}

/**
 * `_razorpay_sign_transaction` (pos_payment_method.py:35-42): signature
 * binding a Razorpay p2p request ID to the reference ID it was issued for.
 */
export function razorpaySignTransaction(
  secret: string | Uint8Array,
  p2pRequestId: string,
  referenceId: string,
): string {
  return odooHmacSha256(
    secret,
    RAZORPAY_SELF_ORDER_HMAC_SCOPE,
    razorpaySignMessage(p2pRequestId, referenceId),
  );
}

/**
 * Constant-time string equality (Odoo uses `odoo.tools.consteq`).
 * Returns false when lengths differ or either value is not the expected hex/string.
 */
export function consteq(actual: string, expected: string): boolean {
  const a = Buffer.from(actual, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}
