// Pure ports of the pos_qfpay behavior of Odoo 20.
// Sources: odoo-old/addons/pos_qfpay/
//   models/pos_payment_method.py  (provider selection, fields, constraint, sign, webhook)
//   controllers/main.py           (trade_no parsing, signature verification)
// Odoo refs are the pinned 20.0 checkout at commit 67611077d3ee.

import { createCipheriv, createHash, timingSafeEqual } from 'node:crypto';

export type CheckResult<R extends string = string> = { ok: true } | { ok: false; reason: R };

/** Provider id registered by pos_qfpay (models/pos_payment_method.py: _get_terminal_provider_selection). */
export const QFPAY_PROVIDER = 'qfpay' as const;

/** The terminal provider selection pair added by pos_qfpay. */
export const TERMINAL_PROVIDER_QFPAY = ['qfpay', 'QFPay'] as const;

/** QFPay payment types (models/pos_payment_method.py: qfpay_payment_type selection). */
export const QFPAY_PAYMENT_TYPES = [
  'card_payment',
  'wx',
  'alipay',
  'payme',
  'union',
  'fps',
  'octopus',
  'unionpay_card',
  'amex_card',
] as const;

export type QfpayPaymentType = (typeof QFPAY_PAYMENT_TYPES)[number];

/** Fields loaded into POS data by _load_pos_data_fields. */
export const QFPAY_POS_DATA_FIELDS = ['qfpay_terminal_ip_address', 'qfpay_payment_type'] as const;

/** Fixed AES IV used by qfpay_sign_request (source constant 'qfpay202306_hjsh'). */
export const QFPAY_AES_IV = 'qfpay202306_hjsh';

/** POS bus notification action emitted by _qfpay_handle_webhook. */
export const QFPAY_NOTIFY_ACTION = 'QFPAY_LATEST_RESPONSE';

/** Currency required by the qfpay terminal constraint. */
export const QFPAY_CURRENCY = 'HKD';

/**
 * _get_terminal_provider_selection: append the QFPay provider to the base
 * selection. Returns a new array; the base selection is not mutated.
 */
export function addQfpayTerminalProvider<T extends string>(
  base: readonly (readonly [T, string])[],
): (readonly [T | typeof QFPAY_PROVIDER, string])[] {
  return [...base, TERMINAL_PROVIDER_QFPAY];
}

/**
 * _load_pos_data_fields: append the QFPay fields to the base POS data field
 * list. Returns a new array; the base list is not mutated.
 */
export function computeQfpayPosDataFields(base: readonly string[]): string[] {
  return [...base, ...QFPAY_POS_DATA_FIELDS];
}

/**
 * _check_qfpay_terminal: QFPay is only valid for HKD currency. The check is
 * per-record in Odoo; this ports the decision for one record.
 */
export function checkQfpayHkdCurrency(input: {
  readonly paymentProvider: string | null | undefined;
  readonly currencyName: string | null | undefined;
}): CheckResult<'qfpay-hkd-only'> {
  if (input.paymentProvider === QFPAY_PROVIDER && input.currencyName !== QFPAY_CURRENCY) {
    return { ok: false, reason: 'qfpay-hkd-only' };
  }
  return { ok: true };
}

export interface QfpayTradeRef {
  readonly paymentUuid: string;
  readonly sessionId: string;
  readonly paymentMethodId: string;
}

/**
 * Format the out_trade_no used by the POS frontend:
 * \`\${uuid}--\${session_id}--\${paymentMethodId}\` (payment_qfpay.js).
 */
export function formatQfpayTradeNo(ref: QfpayTradeRef): string {
  return `${ref.paymentUuid}--${ref.sessionId}--${ref.paymentMethodId}`;
}

/**
 * Parse the out_trade_no from a QFPay notification (controllers/main.py).
 * Returns null when the format is not exactly three '--'-separated parts.
 */
export function parseQfpayTradeNo(tradeNo: string | null | undefined): QfpayTradeRef | null {
  if (typeof tradeNo !== 'string') return null;
  const parts = tradeNo.split('--');
  if (parts.length !== 3) return null;
  const [paymentUuid, sessionId, paymentMethodId] = parts;
  if (!paymentUuid || !sessionId || !paymentMethodId) return null;
  return { paymentUuid, sessionId, paymentMethodId };
}

type QfpayScalar = string | number | boolean;

/**
 * Format one payload value the way Odoo does: strings are single-quoted,
 * numbers/booleans are emitted as their Python-like string value. None/null
 * becomes an empty string (quoted).
 */
function formatQfpayValue(value: QfpayScalar | null | undefined): string {
  if (value === null || value === undefined) return "''";
  if (typeof value === 'string') return `'${value}'`;
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  return String(value);
}

/**
 * Format the payload for signing (qfpay_sign_request): sort items by key,
 * render as `{k='v',n=1}` (strings quoted, non-strings bare), with None as
 * empty string. This matches the Python source's dict-like string, not JSON.
 */
export function formatQfpaySignPayload(
  payload: Readonly<Record<string, QfpayScalar | null | undefined>>,
): string {
  const items = Object.entries(payload)
    .map(([key, value]) => [key, value ?? ''] as const)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const body = items.map(([key, value]) => `${key}=${formatQfpayValue(value)}`).join(',');
  return '{' + body + '}';
}

/**
 * Compute the QFPay request digest: MD5 of (formattedPayload + key), uppercased
 * hex (qfpay_sign_request).
 */
export function computeQfpayDigest(formattedPayload: string, key: string): string {
  return createHash('md5')
    .update(formattedPayload + key, 'utf8')
    .digest('hex')
    .toUpperCase();
}

/**
 * Encrypt the QFPay request payload with AES-128-CBC + PKCS7 and return base64.
 * The IV is the fixed QFPAY_AES_IV constant. The key is UTF-8 encoded (16 bytes
 * for AES-128, as required by QFPay).
 */
export function encryptQfpayPayload(payloadToEncrypt: string, key: string): string {
  const cipher = createCipheriv(
    'aes-128-cbc',
    Buffer.from(key, 'utf8'),
    Buffer.from(QFPAY_AES_IV, 'utf8'),
  );
  const encrypted = Buffer.concat([cipher.update(payloadToEncrypt, 'utf8'), cipher.final()]);
  return encrypted.toString('base64');
}

/**
 * qfpay_sign_request: build the signed/encrypted request body. Returns the
 * base64 ciphertext of `{content:<formatted>, digest:'<md5>'}`.
 *
 * The POS-user / su access guard and the provider==qfpay guard are runtime
 * concerns; the caller enforces them (see ledger).
 */
export function buildQfpaySignedRequest(
  payload: Readonly<Record<string, QfpayScalar | null | undefined>>,
  key: string,
): string {
  const formattedPayload = formatQfpaySignPayload(payload);
  const digest = computeQfpayDigest(formattedPayload, key);
  const payloadToEncrypt = '{content:' + formattedPayload + ", digest:'" + digest + "'}";
  return encryptQfpayPayload(payloadToEncrypt, key);
}

/**
 * Verify a QFPay notification signature (controllers/main.py): MD5 of
 * (rawBody + notificationKey) in uppercased hex must equal the X-QF-SIGN
 * header, compared in constant time.
 */
export function verifyQfpayNotificationSignature(input: {
  readonly rawBody: Uint8Array | string;
  readonly notificationKey: string;
  readonly signatureHeader: string | null | undefined;
}): boolean {
  const header = input.signatureHeader;
  if (typeof header !== 'string' || header.length === 0) return false;
  const body =
    typeof input.rawBody === 'string'
      ? Buffer.from(input.rawBody, 'utf8')
      : Buffer.from(input.rawBody);
  const key = Buffer.from(input.notificationKey, 'utf8');
  const computed = createHash('md5')
    .update(Buffer.concat([body, key]))
    .digest('hex')
    .toUpperCase();
  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(header, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export interface QfpayWebhookData {
  readonly [key: string]: unknown;
}

/**
 * _qfpay_handle_webhook: the notification payload sent to the POS config.
 * The bus/ORM delivery is the caller's responsibility.
 */
export function buildQfpayWebhookNotification(input: {
  readonly response: QfpayWebhookData;
  readonly lineUuid: string;
}): { readonly response: QfpayWebhookData; readonly line_uuid: string } {
  return {
    response: input.response,
    line_uuid: input.lineUuid,
  };
}
