// Pure port of account_qr_code_emv/res.partner.bank.
//
// Source: odoo-old/addons/account_qr_code_emv/models/res_bank.py (Odoo 20 @
// 67611077d3ee). Recordsets, ORM fields, translations and barcode rendering
// stay in the caller: these functions decide the EMVCo payload string, a
// generated value, or the message Odoo would raise.
import { isCurrencyZero } from '@odoo/pkg-currency';

import { crc16, currencyCode, serialize, truncateCodePoints, type EmvField } from './emv';

export interface EmvPartner {
  readonly name: string | null;
  readonly city: string | null;
}

export interface EmvCurrency {
  readonly name: string;
  /** `res.currency.rounding`. */
  readonly rounding: number;
}

export interface EmvBank {
  /** `country_code` (country_id.code). */
  readonly countryCode: string | null;
  /** Only used in the country error message. */
  readonly accountNumber?: string | null;
  readonly partner?: EmvPartner | null;
  readonly includeReference?: boolean;
  readonly proxyType?: string | null;
  readonly proxyValue?: string | null;
}

export interface EmvQrInput {
  readonly bank: EmvBank;
  readonly amount: number;
  readonly currency: EmvCurrency;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
  /**
   * `_get_merchant_account_info` (res_bank.py:77-78) result: the tag and the
   * already-serialized merchant account information. The base hook returns
   * `(None, None)`, which Python treats as truthy; null models a subclass
   * that returns None.
   */
  readonly merchantAccountInfo?: EmvField | null;
  /** `_get_merchant_category_code` (:83-84); the base hook returns '0000'. */
  readonly merchantCategoryCode?: string;
  /**
   * `_get_additional_data_field` (:80-81); the base hook returns None.
   * Receives the already accent-folded and filtered comment.
   */
  readonly getAdditionalDataField?: (comment: string) => string | null;
}

export interface QrGenerationParams {
  readonly barcodeType: 'QR';
  readonly quiet: number;
  readonly width: number;
  readonly height: number;
  readonly humanreadable: number;
  readonly value: string;
}

/** `_get_available_qr_methods` entry: code, label, priority. */
export type QrMethod = readonly [code: string, name: string, priority: number];

export interface EmvErrorCheckInput {
  readonly qrMethod: string;
  readonly merchantAccountInfo?: EmvField | null;
  /** Absent models an empty recordset. */
  readonly bank?: EmvBank | null;
}

/**
 * `_remove_accents` (res_bank.py:37-39): Odoo's NFKD decomposition without
 * combining marks, then the Croatian/Vietnamese đ/Đ to d/D.
 */
export function removeAccents(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replaceAll('Đ', 'D');
}

/** Merchant name (:92-93): accent-free, 25 code points, 'NA' when empty. */
export function merchantName(partnerName: string | null): string {
  return partnerName ? truncateCodePoints(removeAccents(partnerName), 25) : 'NA';
}

/** Merchant city (:93-94): accent-free, 15 code points, '' when empty. */
export function merchantCity(city: string | null): string {
  return city ? truncateCodePoints(removeAccents(city), 15) : '';
}

// res_bank.py:95 keeps only these characters: space, letters, digits,
// underscore, at, dot, backslash, slash, hash, ampersand, plus and hyphen.
const UNSAFE_COMMENT = /[^ A-Za-z0-9_@.\\/#&+-]+/g;

/** Comment sanitizing (:95-96): accent-fold, then drop every other character. */
export function sanitizeComment(comment: string): string {
  return removeAccents(comment).replace(UNSAFE_COMMENT, '');
}

/**
 * Transaction amount (:88-91): a zero amount is omitted; an integral amount
 * is an int (no decimal part), a fractional one keeps its value.
 */
function amountField(amount: number, currency: EmvCurrency): number | null {
  if (isCurrencyZero(amount, currency.rounding)) {
    return null;
  }
  return Number.isInteger(amount) ? Math.trunc(amount) : amount;
}

/**
 * `_get_qr_code_vals_list` (:85-109): the ordered EMVCo fields, before
 * serialization. The merchant account field keeps Odoo's `(None, None)`
 * default, which serializes to nothing.
 */
export function getQrCodeValsList(input: EmvQrInput): EmvField[] {
  const partner = input.bank.partner ?? null;
  const comment = input.structuredCommunication || input.freeCommunication || '';
  const sanitized = sanitizeComment(comment);
  const additionalDataField = input.bank.includeReference
    ? (input.getAdditionalDataField ?? (() => null))(sanitized)
    : null;
  const merchant =
    input.merchantAccountInfo === undefined ? [null, null] : input.merchantAccountInfo;
  return [
    [0, '01'], // Payload Format Indicator
    [1, '12'], // Dynamic QR Code
    [merchant?.[0] ?? null, merchant?.[1] ?? null], // Merchant Account Information
    [52, input.merchantCategoryCode ?? '0000'], // Merchant Category Code
    [53, currencyCode(input.currency.name)], // Transaction Currency
    [54, amountField(input.amount, input.currency)], // Transaction Amount
    [58, input.bank.countryCode], // Country Code
    [59, merchantName(partner?.name ?? null)], // Merchant Name
    [60, merchantCity(partner?.city ?? null)], // Merchant City
    [62, additionalDataField], // Additional Data Field
  ];
}

/**
 * `_get_qr_vals` (:111-120) for 'emv_qr': serialize every field, append the
 * CRC placeholder 6304, then the uppercase 4-digit CRC-16. Any other method
 * returns null: Odoo delegates to the next addon's override.
 */
export function getQrVals(input: EmvQrInput & { readonly qrMethod: string }): string | null {
  if (input.qrMethod !== 'emv_qr') {
    return null;
  }
  const body =
    getQrCodeValsList(input)
      .map(([tag, value]) => serialize(tag, value))
      .join('') + '6304';
  const crc = crc16(new TextEncoder().encode(body));
  return body + crc.toString(16).padStart(4, '0').toUpperCase();
}

/**
 * `_get_qr_code_generation_params` (:122-132): the barcode renderer values
 * for 'emv_qr', or null for another method.
 */
export function getQrCodeGenerationParams(
  input: EmvQrInput & { readonly qrMethod: string },
): QrGenerationParams | null {
  if (input.qrMethod !== 'emv_qr') {
    return null;
  }
  return {
    barcodeType: 'QR',
    quiet: 0,
    width: 128,
    height: 128,
    humanreadable: 1,
    value: getQrVals(input) as string,
  };
}

/**
 * `_check_for_qr_code_errors` (:134-144), EMV branch, in Odoo's check order.
 * Returns the first message or null; the caller decides whether to raise or
 * skip (invoice `_generate_qr_code(silent_errors=...)`).
 */
export function checkForQrCodeErrors(input: EmvErrorCheckInput): string | null {
  if (input.qrMethod !== 'emv_qr') {
    return null;
  }
  // (None, None) is truthy in Python, so the base hook never triggers this.
  if (!(input.merchantAccountInfo === undefined ? [null, null] : input.merchantAccountInfo)) {
    return 'Missing Merchant Account Information.';
  }
  const bank = input.bank ?? null;
  if (!bank?.partner?.city) {
    return 'Missing Merchant City.';
  }
  if (!bank.proxyType) {
    return 'Missing Account Identifier Type.';
  }
  if (!bank.proxyValue) {
    return 'Missing Identifier Value.';
  }
  return null;
}

/**
 * `_get_available_qr_methods` (:146-151): append the EMV method with
 * priority 30. `emvName` is the country-specific name from
 * `_get_emv_qr_code_names`; the base addon has none.
 */
export function getAvailableQrMethods(existing: readonly QrMethod[], emvName?: string): QrMethod[] {
  return [...existing, ['emv_qr', emvName ?? 'EMV Merchant-Presented QR-code', 30]];
}

/**
 * `_get_error_messages_for_qr` (:153-158): an error for 'emv_qr' whenever a
 * country-specific addon did not claim the account. Non-EMV methods return
 * null (Odoo delegates to another addon).
 */
export function getErrorMessagesForQr(qrMethod: string, bank: EmvBank | null): string | null {
  if (qrMethod !== 'emv_qr') {
    return null;
  }
  if (!bank) {
    return 'A bank account is required for EMV QR Code generation.';
  }
  return `No EMV QR Code is available for the country of the account ${bank.accountNumber ?? 'False'}.`;
}
