// Pure port of the Slovak PAY by square QR code behavior.
//
// Source: odoo-old/addons/l10n_sk/models/res_bank.py (Odoo 20 @
// 67611077d3ee:26-127) and models/account_move.py:20-31, on top of
// account's generic QR-code dispatch. Recordsets, ORM fields, invoice views
// and image rendering stay in the caller: these functions decide the
// tab-separated data model, the encoded string, a computed value, or the
// message Odoo would raise.
import { isCurrencyZero, roundCurrency } from '@odoo/pkg-currency';

import { base32hexEncode, concatBytes, crc32 } from './encoding';

/** Maximum lengths imposed by the PAY by square data model (res_bank.py:19-21). */
export const SK_QR_MAX_VARIABLE_SYMBOL = 10;
export const SK_QR_MAX_PAYMENT_NOTE = 140;
export const SK_QR_MAX_BENEFICIARY_NAME = 70;

/**
 * The raw LZMA1 settings Odoo compresses the payload with (res_bank.py:35-41).
 * Bun and Node ship no LZMA codec, so compression is injected: a caller must
 * provide a compressor that produces raw LZMA1 with exactly these settings
 * (the xz filter parameters lc=3, lp=0, pb=2, dict=128 KiB).
 */
export const SK_PAY_BY_SQUARE_LZMA1_FILTER = Object.freeze({
  id: 'LZMA1',
  lc: 3,
  lp: 0,
  pb: 2,
  dictSize: 128 * 1024,
} as const);

/** Raw LZMA1 compressor: input bytes in, compressed stream out. */
export type SkLzma1Compressor = (data: Uint8Array) => Uint8Array;

export interface SkQrCurrency {
  /** `res.currency.name`, e.g. 'EUR'. */
  readonly name: string;
  readonly decimalPlaces: number;
  /** `res.currency.rounding`. */
  readonly rounding: number;
}

export interface SkQrPartnerBank {
  /** `holder_name` (computed from the partner when unset in Odoo). */
  readonly holderName: string | null;
  /** `partner_id.name`. */
  readonly partnerName: string | null;
  readonly bankBic: string | null;
  readonly accountNumber: string | null;
  /** `account_type` selection, e.g. 'iban'. */
  readonly accountType: string | null;
  /** `country_code` (country_id.code). */
  readonly countryCode: string | null;
}

export interface SkPayBySquareInput {
  readonly bank: SkQrPartnerBank;
  readonly amount: number;
  readonly currency: SkQrCurrency;
  /** Context `invoice_date_due` (see skQrDueDateContext). */
  readonly dueDate?: string | Date | null;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
}

export interface SkQrGenerationParams {
  readonly barcodeType: 'QR';
  readonly quiet: number;
  readonly width: number;
  readonly height: number;
  readonly value: string;
}

/**
 * `sanitize_account_number` (odoo/addons/base/models/res_partner_bank.py:8-11):
 * every non-word run removed, then uppercased. Python's \\W is Unicode-aware;
 * the JS regex without the u flag is ASCII-only, which is exact for IBANs.
 */
export function sanitizeAccountNumber(accountNumber: string | null): string | null {
  if (!accountNumber) return null;
  return accountNumber.replace(/\W+/g, '').toUpperCase();
}

/**
 * `float_repr(currency.round(amount), currency.decimal_places)`
 * (odoo/tools/float_utils.py:313-327): round at the currency rounding, zero it
 * at the decimal precision, then print with exactly decimal_places digits.
 */
export function formatSkQrAmount(amount: number, currency: SkQrCurrency): string {
  const rounded = roundCurrency(amount, currency.rounding);
  const precisionRounding = 10 ** -currency.decimalPlaces;
  const value = isCurrencyZero(rounded, precisionRounding) ? 0 : rounded;
  return value.toFixed(currency.decimalPlaces);
}

/** `fields.Date.to_date(due_date).strftime('%Y%m%d')`, empty when unset. */
export function skPayBySquareDueDate(dueDate: string | Date | null | undefined): string {
  if (!dueDate) return '';
  if (dueDate instanceof Date) {
    if (Number.isNaN(dueDate.getTime())) throw new TypeError('invalid due date');
    const month = String(dueDate.getMonth() + 1).padStart(2, '0');
    const day = String(dueDate.getDate()).padStart(2, '0');
    return `${dueDate.getFullYear()}${month}${day}`;
  }
  const day = dueDate.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) throw new TypeError(`invalid due date: ${dueDate}`);
  return `${match[1]}${match[2]}${match[3]}`;
}

/**
 * `re.sub(r'\D', '', communication)[-10:]` (res_bank.py:58-61): digits only,
 * keeping the last ten so the sequence number survives. Python's \\d is the
 * Unicode decimal-digit category, matched here with \\p{Nd}.
 */
export function skPayBySquareVariableSymbol(communication: string): string {
  return [...communication.replace(/[^\p{Nd}]/gu, '')].slice(-SK_QR_MAX_VARIABLE_SYMBOL).join('');
}

/** Python slice by code points, not UTF-16 units. */
function takeChars(text: string, max: number): string {
  return [...text].slice(0, max).join('');
}

/**
 * The tab-separated data model of table 15 of the PAY by square
 * specification, as built by `_get_qr_vals` (res_bank.py:47-86): 19 fields,
 * in order. A tab inside a free-text value is replaced by a space so it
 * cannot shift the fields after it.
 */
export function skPayBySquarePaymentData(input: SkPayBySquareInput): string {
  const { bank, currency } = input;
  const communication = (input.structuredCommunication || input.freeCommunication || '').replace(
    /\t/g,
    ' ',
  );
  const beneficiaryName = (bank.holderName || bank.partnerName || '').replace(/\t/g, ' ');
  return [
    '', // InvoiceID
    '1', // Payments: a single one
    '1', // PaymentOptions: pay order
    formatSkQrAmount(input.amount, currency),
    currency.name,
    skPayBySquareDueDate(input.dueDate),
    skPayBySquareVariableSymbol(communication),
    '', // ConstantSymbol
    '', // SpecificSymbol
    '', // OriginatorsReferenceInformation
    takeChars(communication, SK_QR_MAX_PAYMENT_NOTE),
    '1', // BankAccounts: a single one
    sanitizeAccountNumber(bank.accountNumber) ?? '',
    bank.bankBic ?? '',
    '0', // StandingOrderExt
    '0', // DirectDebitExt
    takeChars(beneficiaryName, SK_QR_MAX_BENEFICIARY_NAME),
    '', // BeneficiaryAddressLine1
    '', // BeneficiaryAddressLine2
  ].join('\t');
}

/**
 * `_l10n_sk_encode_pay_by_square` (res_bank.py:26-45): CRC-32 little-endian in
 * front of the payload, raw LZMA1 compression, then a 4-byte header (two zero
 * bytes and the little-endian uncompressed length) and base32hex without
 * padding. The compressor is injected; see SK_PAY_BY_SQUARE_LZMA1_FILTER.
 */
export function skPayBySquareFrame(paymentData: string, compress: SkLzma1Compressor): string {
  const payload = new TextEncoder().encode(paymentData);
  const checksum = crc32(payload);
  const checked = concatBytes(
    Uint8Array.from([
      checksum & 0xff,
      (checksum >>> 8) & 0xff,
      (checksum >>> 16) & 0xff,
      (checksum >>> 24) & 0xff,
    ]),
    payload,
  );
  if (checked.length > 0xffff) {
    // Python's len(...).to_bytes(2, 'little') raises OverflowError here.
    throw new RangeError(`payload too long for PAY by square: ${checked.length} bytes`);
  }
  const header = Uint8Array.from([0, 0, checked.length & 0xff, (checked.length >>> 8) & 0xff]);
  const compressed = compress(checked);
  return base32hexEncode(concatBytes(header, compressed)).replace(/=+$/, '');
}

/** `_get_qr_code_generation_params` (res_bank.py:88-98) for 'sk_qr'. */
export function skQrGenerationParams(
  input: SkPayBySquareInput,
  compress: SkLzma1Compressor,
): SkQrGenerationParams {
  return {
    barcodeType: 'QR',
    quiet: 0,
    width: 128,
    height: 128,
    value: skPayBySquareFrame(skPayBySquarePaymentData(input), compress),
  };
}

/**
 * `_get_error_messages_for_qr` (res_bank.py:100-111) for 'sk_qr': the
 * eligibility messages joined by CRLF, or null when eligible. Odoo raises the
 * result as a UserError; the base method's messages for other QR methods are
 * not modelled.
 */
export function skQrErrorMessage(bank: SkQrPartnerBank, currency: SkQrCurrency): string | null {
  const messages: string[] = [];
  if (bank.countryCode !== 'SK') {
    messages.push(
      'The bank account must be located in Slovakia to generate a PAY by square QR code.',
    );
  }
  if (currency.name !== 'EUR') {
    messages.push('The currency must be EUR to generate a PAY by square QR code.');
  }
  if (bank.accountType !== 'iban') {
    messages.push('The bank account type must be IBAN to generate a PAY by square QR code.');
  }
  return messages.length > 0 ? messages.join('\r\n') : null;
}

/** `_check_for_qr_code_errors` (res_bank.py:113-118) for 'sk_qr'. */
export function skQrGenerationError(bank: SkQrPartnerBank): string | null {
  if (!bank.holderName && !bank.partnerName) {
    return 'The account receiving the payment must have an account holder name or partner name set.';
  }
  return null;
}

/**
 * `_get_available_qr_methods` (res_bank.py:120-127): SK banking applications
 * read PAY by square, so it is appended with priority 15.
 */
export function skAvailableQrMethod(): readonly [string, string, number] {
  return ['sk_qr', 'PAY by square', 15];
}

/**
 * `_generate_qr_code` (account_move.py:20-31): the invoice forwards its due
 * date through the context because the generic QR signature has no due date.
 */
export function skQrDueDateContext(dueDate: string | null): { invoice_date_due: string | null } {
  return { invoice_date_due: dueDate };
}
