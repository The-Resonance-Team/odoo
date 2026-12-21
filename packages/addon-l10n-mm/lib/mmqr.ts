// Pure port of the Myanmar MMQR (EMVCo) behavior.
//
// Source: odoo-old/addons/l10n_mm/models/res_bank.py (Odoo 20 @ 67611077d3ee),
// on top of account_qr_code_emv/models/res_bank.py. Recordsets, ORM fields,
// the invoice view and image rendering stay in the caller: these functions
// decide the payload string, a computed value, or the message Odoo raises.
// The base EMVCo assembly is imported from @odoo/addon-account-qr-code-emv
// through its entry point.
import {
  checkForQrCodeErrors,
  codePointLength,
  crc16,
  getErrorMessagesForQr,
  getQrCodeValsList,
  serialize,
  truncateCodePoints,
  type EmvBank,
  type EmvCurrency,
  type EmvField,
} from '@odoo/addon-account-qr-code-emv';

/** res.partner.bank with the Myanmar MMQR fields (res_bank.py:16-29). */
export interface MmPartnerBank extends EmvBank {
  /** `l10n_mm_terminal_id`; empty when the merchant has no terminal. */
  readonly terminalId?: string | null;
  /** `l10n_mm_merchant_name`, Myanmar Unicode. */
  readonly merchantName?: string | null;
  /** `l10n_mm_merchant_city`, Myanmar Unicode; falls back to the partner city. */
  readonly merchantCity?: string | null;
}

/** Parameters of `_get_qr_vals` for one MM bank account. */
export interface MmEmvQrInput {
  readonly bank: MmPartnerBank;
  readonly amount: number;
  readonly currency: EmvCurrency;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
}

/** Parameters of the QR checks and error messages. */
export interface MmQrCheckInput {
  readonly bank: MmPartnerBank;
  readonly currency: EmvCurrency;
  readonly qrMethod: string;
}

/** Fields the `_check_mm_proxy` constraint reads (res_bank.py:31-43). */
export interface MmProxyInput {
  readonly countryCode: string | null;
  readonly proxyType: string | null;
  readonly proxyValue?: string | null;
  readonly terminalId?: string | null;
}

const MM_COUNTRY = 'MM';
const MM_PROXY_TYPE = 'merchant_id';
const MM_GUID = 'com.mmqrpay.www';
const MM_DEFAULT_TERMINAL_ID = '000000';
const MM_LANGUAGE_PREFERENCE = 'MY';

// Python str.isdigit() is Unicode-aware (Numeric_Type Decimal or Digit).
// \p{Nd} covers every decimal digit; Python also accepts digit characters
// such as superscripts, which this pattern does not (docs/diff/l10n-mm.md).
const PY_DIGITS = /^\p{Nd}+$/u;
// Python re \d is Unicode-aware too; {1,25} bounds the terminal id.
const PY_TERMINAL_ID = /^\p{Nd}{1,25}$/u;

/**
 * `_check_mm_proxy` (res_bank.py:31-43): for an MM account, the proxy type is
 * a Merchant ID (or none/unset), the merchant id is 16 digits and the
 * terminal id is at most 25 digits. Returns Odoo's ValidationError message for
 * one account or null; the caller loops over the recordset and raises.
 */
export function checkMmProxy(bank: MmProxyInput): string | null {
  if (bank.countryCode !== MM_COUNTRY) {
    return null;
  }
  const proxyType = bank.proxyType;
  if (proxyType !== null && proxyType !== 'none' && proxyType !== MM_PROXY_TYPE) {
    return 'The account identifier type of an MMQR code must be a Merchant ID.';
  }
  if (proxyType === MM_PROXY_TYPE) {
    const proxyValue = bank.proxyValue ?? '';
    if (!PY_DIGITS.test(proxyValue)) {
      return 'The Merchant ID of an MMQR code must only contain digits.';
    }
    if (codePointLength(proxyValue) !== 16) {
      return 'The Merchant ID of an MMQR code must be 16 digits long.';
    }
  }
  if (bank.terminalId && !PY_TERMINAL_ID.test(bank.terminalId)) {
    return 'The Terminal ID of an MMQR code must be at most 25 digits long.';
  }
  return null;
}

/**
 * `_get_emv_qr_code_names` (res_bank.py:45-47): the MM contribution is the
 * "MMQR Code" name; other localizations contribute their own names.
 */
export function emvQrCodeName(countryCode: string | null): string | undefined {
  return countryCode === MM_COUNTRY ? 'MMQR Code' : undefined;
}

/**
 * `_compute_country_proxy_keys` (res_bank.py:49-53): MM enables the Merchant
 * ID identifier; the base compute sets an empty string.
 */
export function countryProxyKeys(countryCode: string | null): string {
  return countryCode === MM_COUNTRY ? MM_PROXY_TYPE : '';
}

/**
 * `_compute_display_qr_setting` (res_bank.py:55-59): MM accounts show the QR
 * settings; the base compute sets false.
 */
export function displayQrSetting(countryCode: string | null): boolean {
  return countryCode === MM_COUNTRY;
}

/**
 * `_get_merchant_account_info` (res_bank.py:61-72): tag 26 carries the MM
 * globally unique identifier, the first 15 digits of the 16-digit Merchant ID
 * and the terminal id (default "000000"). The fallback is Odoo's
 * `(None, None)`, which serializes to nothing.
 */
function merchantAccountInfo(bank: MmPartnerBank): EmvField {
  if (bank.countryCode !== MM_COUNTRY || bank.proxyType !== MM_PROXY_TYPE) {
    return [null, null];
  }
  // Odoo slices proxy_value directly; an unset value would raise TypeError
  // there, but the QR error checks reject it before generation. '' keeps this
  // pure function total.
  const merchantAccountVals: EmvField[] = [
    [0, MM_GUID], // Globally Unique Identifier
    [1, truncateCodePoints(bank.proxyValue ?? '', 15)], // Merchant ID
    [2, bank.terminalId || MM_DEFAULT_TERMINAL_ID], // Terminal ID
  ];
  return [26, merchantAccountVals.map(([tag, value]) => serialize(tag, value)).join('')];
}

/**
 * `_get_additional_data_field` (res_bank.py:74-77): MM puts the reference
 * label in sub-tag 05, capped at 25 code points. The base hook returns None.
 */
function additionalDataField(bank: MmPartnerBank, comment: string): string | null {
  if (bank.countryCode !== MM_COUNTRY) {
    return null;
  }
  return serialize(5, truncateCodePoints(comment, 25)); // Reference Label
}

/**
 * Merchant Information - Language Template of `_get_qr_code_vals_list`
 * (res_bank.py:81-88): language preference MY, the Myanmar Unicode merchant
 * name (25 code points) and city (15, falling back to the account holder's
 * city). Sub-fields with an empty value are omitted by `_serialize`.
 */
function merchantInformationLanguageTemplate(bank: MmPartnerBank): string {
  const merchantInfoVals: EmvField[] = [
    [0, MM_LANGUAGE_PREFERENCE], // Language Preference
    [1, truncateCodePoints(bank.merchantName ?? '', 25)], // Merchant Name - Myanmar Unicode
    [2, truncateCodePoints(bank.merchantCity || bank.partner?.city || '', 15)], // Merchant City
  ];
  return merchantInfoVals.map(([tag, value]) => serialize(tag, value)).join('');
}

/**
 * `_get_qr_code_vals_list` (res_bank.py:79-89 plus
 * account_qr_code_emv/res_bank.py:87-111): the base ordered EMVCo fields with
 * the MM merchant account info and reference label, then tag 64 for MM.
 */
export function mmQrCodeValsList(input: MmEmvQrInput): EmvField[] {
  const valsList = getQrCodeValsList({
    bank: input.bank,
    amount: input.amount,
    currency: input.currency,
    freeCommunication: input.freeCommunication,
    structuredCommunication: input.structuredCommunication,
    merchantAccountInfo: merchantAccountInfo(input.bank),
    getAdditionalDataField: (comment) => additionalDataField(input.bank, comment),
  });
  if (input.bank.countryCode === MM_COUNTRY) {
    valsList.push([64, merchantInformationLanguageTemplate(input.bank)]);
  }
  return valsList;
}

/**
 * `_get_qr_vals` (account_qr_code_emv/res_bank.py:113-120): serialize every
 * field, append the CRC placeholder 6304, then the uppercase CRC-16.
 */
export function buildMmEmvQrPayload(input: MmEmvQrInput): string {
  const body =
    mmQrCodeValsList(input)
      .map(([tag, value]) => serialize(tag, value))
      .join('') + '6304';
  const crc = crc16(new TextEncoder().encode(body));
  return body + crc.toString(16).padStart(4, '0').toUpperCase();
}

/**
 * `_get_error_messages_for_qr` (res_bank.py:91-97): for an MM account the
 * currency must be MMK and no other message applies; other accounts fall
 * through to the base account_qr_code_emv message.
 */
export function mmQrErrorMessage(input: MmQrCheckInput): string | null {
  if (input.qrMethod === 'emv_qr' && input.bank.countryCode === MM_COUNTRY) {
    if (input.currency.name !== 'MMK') {
      return "Can't generate an MMQR code with a currency other than MMK.";
    }
    return null;
  }
  return getErrorMessagesForQr(input.qrMethod, input.bank);
}

/**
 * `_check_for_qr_code_errors` (res_bank.py:99-106), MM branch first, in
 * Odoo's check order, then account_qr_code_emv/res_bank.py:136-146. Returns the
 * first message or null; the caller decides whether to raise or silently skip.
 */
export function checkMmQrCode(input: MmQrCheckInput): string | null {
  const { bank } = input;
  if (input.qrMethod === 'emv_qr' && bank.countryCode === MM_COUNTRY) {
    if (bank.proxyType !== MM_PROXY_TYPE) {
      return 'The account identifier type of an MMQR code must be a Merchant ID.';
    }
    if (!bank.merchantName) {
      return 'Missing Merchant Name (Myanmar Unicode).';
    }
  }
  return checkForQrCodeErrors({
    qrMethod: input.qrMethod,
    bank,
    merchantAccountInfo: merchantAccountInfo(bank),
  });
}
