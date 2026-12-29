// Payment transaction decisions: the checkout-form payload, the redirect
// rendering values, the payment-data update plan and amount extraction.
//
// Source: odoo-old/addons/payment_iyzico/models/payment_transaction.py
// (Odoo 20 @ 67611077d3ee). Recordsets and ORM fields stay in the caller:
// these functions take plain values (transaction id, amount, partner
// snapshot, base URL, language) and return plain data.
//
// The request payload keys (basketItems, buyer, callbackUrl, ...) are Iyzico's
// API contract and keep their exact spelling.

/** A parsed JSON payment payload, as the provider or webhook sends it. */
export type PaymentData = Readonly<Record<string, unknown>>;

/** Python truthiness of a JSON value; NaN and empty containers are handled. */
export function pyTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false) {
    return false;
  }
  if (typeof value === 'number') {
    return Number.isNaN(value) || value !== 0;
  }
  if (typeof value === 'string') {
    return value !== '';
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (typeof value === 'object') {
    return Object.keys(value).length > 0;
  }
  return true;
}

/** Python str() for the scalar values that appear in payment data. */
export function pyStr(value: unknown): string {
  if (value === null || value === undefined) {
    return 'None';
  }
  if (value === true) {
    return 'True';
  }
  if (value === false) {
    return 'False';
  }
  return String(value);
}

/** True for the characters Python str.split() treats as whitespace. */
function isPythonWhitespace(codePoint: number): boolean {
  return (
    codePoint === 0x20 ||
    (codePoint >= 0x09 && codePoint <= 0x0d) ||
    (codePoint >= 0x1c && codePoint <= 0x1f) ||
    codePoint === 0x85 ||
    codePoint === 0xa0 ||
    codePoint === 0x1680 ||
    (codePoint >= 0x2000 && codePoint <= 0x200a) ||
    codePoint === 0x2028 ||
    codePoint === 0x2029 ||
    codePoint === 0x202f ||
    codePoint === 0x205f ||
    codePoint === 0x3000
  );
}

function splitOnPythonWhitespace(value: string): string[] {
  const words: string[] = [];
  let word = '';
  for (const char of value) {
    if (isPythonWhitespace(char.codePointAt(0) ?? 0)) {
      if (word) {
        words.push(word);
        word = '';
      }
    } else {
      word += char;
    }
  }
  if (word) words.push(word);
  return words;
}

/**
 * payment/utils.py split_partner_name: first name (all but the last word) and
 * last name (the last word), split on Python whitespace. An empty name has no
 * words; Odoo would raise IndexError, this returns two empty strings.
 */
export function splitPartnerName(partnerName: string): readonly [string, string] {
  const parts = splitOnPythonWhitespace(partnerName);
  if (parts.length === 0) {
    return ['', ''];
  }
  if (parts.length === 1) {
    return [parts[0], ''];
  }
  return [parts.slice(0, -1).join(' '), parts[parts.length - 1]];
}

/** str(id).zfill(5) for a positive record id. */
export function identityNumber(partnerId: number): string {
  return String(partnerId).padStart(5, '0');
}

/** The partner fields the payload reads. */
export interface PartnerSnapshot {
  readonly id: number;
  readonly name: string;
  readonly address: string;
  readonly city: string;
  readonly countryName: string;
  readonly email: string;
}

/** The transaction and provider values _iyzico_prepare_cf_initialize_payload reads. */
export interface CfInitializeInput {
  readonly transactionId: number;
  readonly amount: number;
  readonly reference: string;
  readonly partner: PartnerSnapshot;
  /** currency_id.name. */
  readonly currencyName: string;
  /** env.lang, e.g. 'tr_TR'. */
  readonly language: string;
  /** provider.get_base_url(). */
  readonly baseUrl: string;
}
