// Pure port of payment_paymob/controllers/main.py helpers.
//
// Source: odoo-old/addons/payment_paymob/controllers/main.py (Odoo 20 @
// 67611077d3ee). HTTP routes, transaction search, Forbidden responses and
// `_record` stay in the caller; normalization and signature computation are
// pure and live here.

import { createHmac } from 'node:crypto';

import { SIGNATURE_FIELDS, type SignatureField } from './const';

/** `PaymobController._return_url` (main.py:21). */
export const RETURN_URL = '/payment/paymob/return';

/** `PaymobController._webhook_url` (main.py:22). */
export const WEBHOOK_URL = '/payment/paymob/webhook';

/** Raw notification or redirect data: the JSON object or the query dict. */
export type PaymobRawPaymentData = Readonly<Record<string, unknown>>;

/** Normalized payment data: every value a string, as the signature expects. */
export type NormalizedPaymobData = Record<string, string | null>;

/** Python `str()` for the JSON scalar types Paymob sends. */
function pythonStr(value: unknown): string {
  if (value === null || value === undefined) return 'None';
  return String(value);
}

/** `json.dumps()` for a boolean, `str()` otherwise (main.py:88-91). */
function normalizeField(value: unknown): string {
  return typeof value === 'boolean' ? JSON.stringify(value) : pythonStr(value);
}

/**
 * `_normalize_response` (main.py:70-100): the signature fields in order,
 * plus the nested values the flat signature keys cannot carry. Webhook data
 * (parsed JSON) and redirect data (strings) become the same shape.
 */
export function normalizeResponse(
  paymentData: PaymobRawPaymentData,
  hmacSignature?: string | null,
): NormalizedPaymobData {
  const response: NormalizedPaymobData = {};
  for (const field of SIGNATURE_FIELDS) {
    response[field] = normalizeField(field in paymentData ? paymentData[field] : 'false');
  }
  const orderData = (paymentData.order ?? {}) as Readonly<Record<string, unknown>>;
  const sourceData = (paymentData.source_data ?? {}) as Readonly<Record<string, unknown>>;
  const data = paymentData.data as Readonly<Record<string, unknown>> | null | undefined;
  response['data.message'] = (data?.message as string | null | undefined) ?? null;
  response.hmac = hmacSignature ?? null;
  response.order = pythonStr(orderData.id);
  response.merchant_order_id = (orderData.merchant_order_id as string | null | undefined) ?? null;
  response['source_data.pan'] = (sourceData.pan as string | null | undefined) ?? null;
  response['source_data.sub_type'] = (sourceData.sub_type as string | null | undefined) ?? null;
  response['source_data.type'] = (sourceData.type as string | null | undefined) ?? null;
  return response;
}

/**
 * `_compute_signature` (main.py:102-120): join the signature fields in
 * `SIGNATURE_FIELDS` order (missing ones as 'false'), then HMAC-SHA512 with
 * the provider key, hex encoded. Odoo's own test fixes the expected value.
 */
export function computeSignature(
  payload: Readonly<Partial<Record<SignatureField, string | null>>>,
  hmacKey: string,
): string {
  const signingString = SIGNATURE_FIELDS.map((field) => payload[field] ?? 'false').join('');
  return createHmac('sha512', hmacKey).update(signingString, 'utf8').digest('hex');
}
