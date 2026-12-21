// Pure port of the Cambodia res.partner.bank helpers that are not payload
// building: the Bakong constraint, the computed selection values, and the QR
// error messages.
//
// Source: odoo-old/addons/l10n_kh/models/res_bank.py (Odoo 20 @
// 67611077d3ee), on top of account_qr_code_emv/models/res_bank.py. The ORM
// fields, computes and constraint triggers stay in the caller.
import {
  checkForQrCodeErrors,
  codePointLength,
  getErrorMessagesForQr,
} from '@odoo/addon-account-qr-code-emv';

import { KH_PROXY_TYPE_SET, khMerchantAccountInfo, type KhPartnerBank } from './khqr';

/**
 * A bank account as the constraint reads it. `proxyType` null models Odoo's
 * False empty value.
 */
export interface KhProxyInput {
  readonly countryCode: string | null;
  readonly proxyType: string | null;
  readonly proxyValue?: string | null;
  readonly merchantId?: string | null;
}

/**
 * Python `re.match(r"^[a-zA-Z0-9_].*@[a-zA-Z0-9_].*$", value)`
 * (res_bank.py:23). Python `$` also matches before one trailing newline and
 * `.` excludes newlines; JS `$` does not, so the trailing newline is removed
 * first and the pattern excludes newlines explicitly.
 */
function matchesBakongId(value: string): boolean {
  const candidate = value.endsWith('\n') ? value.slice(0, -1) : value;
  return /^[a-zA-Z0-9_][^\n]*@[a-zA-Z0-9_][^\n]*$/.test(candidate);
}

/**
 * `_check_kh_proxy` (res_bank.py:21-30) for one KH account; the caller loops
 * over the recordset and raises the first returned message. Returns Odoo's
 * ValidationError message or null.
 *
 * The checks are in Odoo's order: an unsupported identifier type, then an
 * invalid Bakong identifier, then a corporate account without a merchant id.
 */
export function checkKhProxy(bank: KhProxyInput): string | null {
  if (bank.countryCode !== 'KH') {
    return null;
  }
  const proxyType = bank.proxyType;
  // Odoo accepts the two Bakong types, 'none' and False; null models False.
  if (proxyType !== null && proxyType !== 'none' && !KH_PROXY_TYPE_SET.has(proxyType)) {
    return 'The account identifier type must be Bakong Account ID';
  }
  if (proxyType !== null && KH_PROXY_TYPE_SET.has(proxyType)) {
    if (
      !bank.proxyValue ||
      !matchesBakongId(bank.proxyValue) ||
      codePointLength(bank.proxyValue) > 32
    ) {
      return 'Please enter a valid Bakong Account ID.';
    }
  }
  if (proxyType === 'bakong_id_merchant' && !bank.merchantId) {
    return 'Merchant ID is missing.';
  }
  return null;
}

/**
 * `_get_emv_qr_code_names` (res_bank.py:50-52): the KH contribution is the
 * "KHQR Code" name; other localizations contribute their own names.
 */
export function emvQrCodeName(countryCode: string | null): string | undefined {
  return countryCode === 'KH' ? 'KHQR Code' : undefined;
}

/** `_compute_country_proxy_keys` (res_bank.py:54-58): KH enables the two Bakong types. */
export function countryProxyKeys(countryCode: string | null): string {
  return countryCode === 'KH' ? 'bakong_id_solo,bakong_id_merchant' : '';
}

/**
 * `_compute_display_qr_setting` (res_bank.py:45-48): KH accounts show the QR
 * settings when the company enabled QR codes; the base compute always sets
 * false for every other country.
 */
export function displayQrSetting(countryCode: string | null, companyQrCode: boolean): boolean {
  return countryCode === 'KH' ? companyQrCode : false;
}

/** The values the two QR error hooks read. */
export interface KhQrCheckInput {
  readonly qrMethod: string;
  readonly bank: KhPartnerBank;
  readonly currency: { readonly name: string };
}

/**
 * `_get_error_messages_for_qr` (res_bank.py:83-89): for a KH account and
 * 'emv_qr' only KHR and USD are allowed, and a valid currency returns null.
 * Every other case delegates to the base message.
 */
export function khQrErrorMessage(input: KhQrCheckInput): string | null {
  const { bank } = input;
  if (input.qrMethod === 'emv_qr' && bank.countryCode === 'KH') {
    if (input.currency.name !== 'KHR' && input.currency.name !== 'USD') {
      return "Can't generate a KHQR code with a currency other than KHR or USD.";
    }
    return null;
  }
  return getErrorMessagesForQr(input.qrMethod, bank);
}

/**
 * `_check_for_qr_code_errors` (res_bank.py:91-95) in Odoo's check order:
 * a KH EMV account must use a Bakong identifier type, then the base checks run
 * on the KH merchant information. Returns the first message or null; the
 * caller decides whether to raise or skip.
 */
export function checkKhQrCode(input: KhQrCheckInput): string | null {
  const { bank } = input;
  if (
    input.qrMethod === 'emv_qr' &&
    bank.countryCode === 'KH' &&
    !KH_PROXY_TYPE_SET.has(bank.proxyType ?? '')
  ) {
    return 'The account identifier type of KHQR must be a Bakong Account ID';
  }
  return checkForQrCodeErrors({
    qrMethod: input.qrMethod,
    merchantAccountInfo: khMerchantAccountInfo(bank),
    bank,
  });
}
