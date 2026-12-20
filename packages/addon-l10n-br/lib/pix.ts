// Pure port of l10n_br/models/res_partner_bank.py (Pix / Brazilian EMV QR).
//
// Source: odoo-old/addons/l10n_br/models/res_partner_bank.py (Odoo 20 @
// 67611077d3ee), on top of account_qr_code_emv. Recordsets, ORM fields,
// translations, the emv barcode renderer and the invoice stay in the caller:
// these functions take plain bank values and return the payload, a field
// list, the renderer values or the message Odoo would raise.

import {
  checkForQrCodeErrors,
  crc16,
  getErrorMessagesForQr,
  getQrCodeValsList,
  serialize,
  type EmvBank,
  type EmvCurrency,
  type EmvField,
  type QrGenerationParams,
} from '@odoo/addon-account-qr-code-emv';

import { validateIdentifier } from './partner-identifiers';

/** `proxy_type` values accepted for Pix (res_partner_bank.py:15-27, :31). */
export const BR_PROXY_TYPES = ['email', 'mobile', 'br_cpf_cnpj', 'br_random'] as const;

export type BrProxyType = (typeof BR_PROXY_TYPES)[number];

export interface BrBank extends EmvBank {
  readonly displayName?: string | null;
}

export interface BrQrInput {
  readonly bank: BrBank;
  readonly amount: number;
  readonly currency: EmvCurrency;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
}

const RANDOM_KEY_RE =
  /^[a-fA-F0-9]{8}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{4}-[a-fA-F0-9]{12}$/;
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}/g;

/**
 * The strict part of `email_normalize` (odoo/tools/mail.py:894-928): exactly
 * one address found, ASCII local part lowercased, domain lowercased.
 *
 * The `getaddresses` name parsing and IDNA encoding are not modelled; a plain
 * address gives the same result.
 */
export function normalizeEmail(text: string): string | null {
  const emails = text.match(EMAIL_RE) ?? [];
  if (emails.length !== 1) {
    return null;
  }
  const email = emails[0] as string;
  const at = email.lastIndexOf('@');
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const asciiLocal = [...local].every((char) => (char.codePointAt(0) ?? 0) <= 0x7f);
  const normalizedLocal = asciiLocal ? local.toLowerCase() : local;
  return `${normalizedLocal}@${domain.toLowerCase()}`;
}

/** Python `str.isalnum` for a non-empty string. */
function isAlnum(value: string): boolean {
  return /^[\p{L}\p{N}]+$/u.test(value);
}

/**
 * `_check_br_proxy` (res_partner_bank.py:28-70): the first constraint message
 * for a Brazilian bank account, or null. Odoo raises ValidationError; this
 * returns the message. Non-Brazilian accounts and `none` are not checked.
 */
export function checkBrProxy(bank: BrBank): string | null {
  if (bank.countryCode !== 'BR' || (bank.proxyType ?? 'none') === 'none') {
    return null;
  }
  const type = bank.proxyType ?? '';
  const value = bank.proxyValue ?? '';
  if (!(BR_PROXY_TYPES as readonly string[]).includes(type)) {
    return 'The account identifier type must be Email Address, Mobile Number, CPF/CNPJ (BR) or Random Key (BR) for Pix code generation.';
  }
  if (type === 'email' && !normalizeEmail(value)) {
    return `${value} is not a valid email.`;
  }
  if (
    type === 'br_cpf_cnpj' &&
    (!value ||
      !(
        validateIdentifier('BR_CN', value).valid ||
        validateIdentifier('BR_TIN', value, 'setnull').valid
      ) ||
      !isAlnum(value))
  ) {
    return `${value} is not a valid CPF or CNPJ (don't include periods or dashes).`;
  }
  if (type === 'mobile' && (!value || !value.startsWith('+55') || value.length !== 14)) {
    return `The mobile number ${value} is invalid. It must start with +55, contain a 2 digit territory or state code followed by a 9 digit number.`;
  }
  if (type === 'br_random' && (!value || !RANDOM_KEY_RE.test(value))) {
    return `The random key ${value} is invalid, the format looks like this: 71d6c6e1-64ea-4a11-9560-a10870c40ca2`;
  }
  return null;
}

/**
 * `_get_emv_qr_code_names` (res_partner_bank.py:71-74): the Brazilian name of
 * the EMV method. Undefined for another country (the base name applies).
 */
export function brEmvQrCodeName(countryCode: string | null): string | undefined {
  return countryCode === 'BR' ? 'Pix QR Code' : undefined;
}

/**
 * `_compute_country_proxy_keys` (res_partner_bank.py:75-80): Brazil accepts
 * the four Pix key types.
 */
export function brCountryProxyKeys(countryCode: string | null, base: string): string {
  return countryCode === 'BR' ? BR_PROXY_TYPES.join(',') : base;
}

/**
 * `_compute_display_qr_setting` (res_partner_bank.py:81-86): QR settings are
 * displayed for Brazilian accounts, otherwise the base value.
 */
export function brDisplayQrSetting(countryCode: string | null, base: boolean): boolean {
  return countryCode === 'BR' ? true : base;
}

/**
 * `_get_additional_data_field` (res_partner_bank.py:87-93): for Brazil only
 * Pix-safe characters are kept in the comment; another country delegates
 * (null models the base hook returning None).
 */
export function brAdditionalDataField(comment: string): string | null {
  return serialize(5, comment.replace(/[^a-zA-Z0-9*]/g, ''));
}

/**
 * `_get_merchant_account_info` (res_partner_bank.py:107-117): the Pix GUI
 * `br.gov.bcb.pix` and the key, under tag 26. Null means delegate to the base
 * hook (which returns `(None, None)`).
 */
export function brMerchantAccountInfo(bank: BrBank): EmvField | null {
  if (bank.countryCode !== 'BR') {
    return null;
  }
  return [26, serialize(0, 'br.gov.bcb.pix') + serialize(1, bank.proxyValue ?? null)];
}

/**
 * Odoo's `float_round` HALF-UP branch (odoo/tools/float_utils.py): shift by the
 * rounding factor, nudge a tie by one ULP in the value's direction, round.
 */
export function floatRound(value: number, precisionDigits: number): number {
  const roundingFactor = 10 ** -precisionDigits;
  if (roundingFactor === 0 || value === 0) {
    return 0;
  }
  const normalized = value / roundingFactor;
  const sign = Math.sign(normalized) || 1;
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 52);
  return Math.round(normalized + sign * epsilon) * roundingFactor;
}

/** Odoo's `float_repr` (odoo/tools/float_utils.py): HALF-UP round, fixed decimals. */
export function floatRepr(value: number, precisionDigits: number): string {
  return floatRound(value, precisionDigits).toFixed(precisionDigits);
}

/**
 * `_get_qr_code_vals_list` (res_partner_bank.py:94-105): the base field list,
 * then for Brazil a two-decimal amount, an uppercase alphanumeric merchant
 * name, an uppercase city and the default `***` comment.
 */
export function brQrCodeValsList(input: BrQrInput): EmvField[] {
  const merchant = brMerchantAccountInfo(input.bank);
  const base = getQrCodeValsList({
    bank: input.bank,
    amount: input.amount,
    currency: input.currency,
    freeCommunication: input.freeCommunication,
    structuredCommunication: input.structuredCommunication,
    merchantAccountInfo: merchant ?? [null, null],
    // For another country the BR override delegates to the base hook (None).
    ...(input.bank.countryCode === 'BR' ? { getAdditionalDataField: brAdditionalDataField } : {}),
  });
  if (input.bank.countryCode !== 'BR') {
    return base;
  }
  const fields = base.map(
    ([tag, value]) => [tag, value] as [number | null, string | number | null],
  );
  fields[5] = [fields[5]?.[0] ?? 54, input.amount ? floatRepr(input.amount, 2) : null];
  fields[7] = [
    fields[7]?.[0] ?? 59,
    String(fields[7]?.[1] ?? '')
      .replace(/[^a-zA-Z0-9 ]/g, '')
      .toUpperCase(),
  ];
  fields[8] = [fields[8]?.[0] ?? 60, String(fields[8]?.[1] ?? '').toUpperCase()];
  if (!fields[9]?.[1]) {
    fields[9] = [fields[9]?.[0] ?? 62, brAdditionalDataField('***')];
  }
  return fields;
}

/**
 * `_get_qr_vals` for 'emv_qr' (account_qr_code_emv/models/res_bank.py:111-120)
 * with the Brazilian field list. Null for another method.
 */
export function brQrVals(input: BrQrInput & { readonly qrMethod: string }): string | null {
  if (input.qrMethod !== 'emv_qr') {
    return null;
  }
  const body =
    brQrCodeValsList(input)
      .map(([tag, value]) => serialize(tag, value))
      .join('') + '6304';
  const crc = crc16(new TextEncoder().encode(body));
  return body + crc.toString(16).padStart(4, '0').toUpperCase();
}

/** `_get_qr_code_generation_params` (account_qr_code_emv/models/res_bank.py:122-132) for Brazil. */
export function brQrCodeGenerationParams(
  input: BrQrInput & { readonly qrMethod: string },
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
    value: brQrVals(input) as string,
  };
}

/**
 * `_get_error_messages_for_qr` (res_partner_bank.py:118-126): Pix only works
 * with BRL; for another country the base message applies.
 */
export function brQrErrorMessage(
  qrMethod: string,
  bank: BrBank | null,
  currencyName: string,
): string | null {
  if (qrMethod === 'emv_qr' && bank?.countryCode === 'BR') {
    return currencyName === 'BRL'
      ? null
      : "Can't generate a Pix QR code with a currency other than BRL.";
  }
  return getErrorMessagesForQr(qrMethod, bank);
}

/** `_check_for_qr_code_errors` input with the Brazilian bank extensions. */
export interface BrQrErrorCheckInput {
  readonly qrMethod: string;
  readonly merchantAccountInfo?: EmvField | null;
  readonly bank?: BrBank | null;
}

/**
 * `_check_for_qr_code_errors` (res_partner_bank.py:127-144): the Pix proxy type
 * check first, then the base checks. Returns the first message or null.
 */
export function brQrCodeErrors(input: BrQrErrorCheckInput): string | null {
  const bank = input.bank;
  if (
    input.qrMethod === 'emv_qr' &&
    bank?.countryCode === 'BR' &&
    !(BR_PROXY_TYPES as readonly string[]).includes(bank.proxyType ?? '')
  ) {
    const displayName = bank.displayName ?? bank.accountNumber ?? 'False';
    return `To generate a Pix code the account identifier type for ${displayName} must be Email Address, Mobile Number, CPF/CNPJ (BR) or Random Key (BR).`;
  }
  return checkForQrCodeErrors(input);
}
