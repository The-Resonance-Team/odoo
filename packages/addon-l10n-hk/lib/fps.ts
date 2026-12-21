// Pure port of the Hong Kong FPS EMV QR behavior.
//
// Source: odoo-old/addons/l10n_hk/models/res_bank.py (Odoo 20 @
// 67611077d3ee), on top of account_qr_code_emv/models/res_bank.py.
// Recordsets, ORM fields, the invoice view and image rendering stay in the
// caller: these functions decide the payload string, a computed value, or the
// message Odoo would raise.
import {
  checkForQrCodeErrors,
  codePointLength,
  getErrorMessagesForQr,
  getQrVals,
  serialize,
  type EmvBank,
  type EmvCurrency,
  type EmvField,
} from '@odoo/addon-account-qr-code-emv';

import { HkPortError } from './errors';

export interface HkPartnerBank extends EmvBank {
  /** `proxy_type`: 'id', 'mobile', 'email', 'none' or unset. */
  readonly proxyType: string | null;
  /** `proxy_value`: the FPS identifier value. */
  readonly proxyValue: string | null;
  readonly includeReference: boolean;
}

/** `res.currency` values the payload and error decisions read. */
export type HkQrCurrency = EmvCurrency;

export interface HkEmvQrInput {
  readonly bank: HkPartnerBank;
  readonly amount: number;
  readonly currency: HkQrCurrency;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
}

export interface HkQrCheckInput {
  readonly bank: HkPartnerBank;
  readonly currency: HkQrCurrency;
  readonly qrMethod: string;
}

// _get_merchant_account_info fps_type_mapping (res_bank.py:49-53).
const PROXY_TYPE_TO_FPS: Readonly<Record<string, number>> = {
  id: 2,
  mobile: 3,
  email: 4,
};

// The three FPS identifier types added to the proxy_type selection.
const FPS_PROXY_TYPES = ['id', 'mobile', 'email'] as const;
const FPS_PROXY_TYPE_SET: ReadonlySet<string> = new Set(FPS_PROXY_TYPES);
// _check_hk_proxy also accepts the base 'none' and an unset value.
const CONSTRAINT_PROXY_TYPES: ReadonlySet<string> = new Set([...FPS_PROXY_TYPES, 'none']);
const FPS_GUID = 'hk.com.hkicl';
const FPS_QR_CURRENCIES: ReadonlySet<string> = new Set(['HKD', 'CNY']);

// _check_hk_proxy: Python \d is any Unicode decimal digit, hence \p{Nd}.
const MOBILE_RE = /^[+]\p{Nd}{1,3}-\p{Nd}{6,12}$/u;
// odoo/tools/mail.py:804 single_email_re (re.VERBOSE has no spaces here).
const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/;

/**
 * `_get_emv_qr_code_names` (res_bank.py:29-31): the HK contribution is the
 * "FPS QR Code" name; other localizations contribute their own names.
 */
export function emvQrCodeName(countryCode: string | null): string | undefined {
  return countryCode === 'HK' ? 'FPS QR Code' : undefined;
}

/** `_compute_country_proxy_keys` (res_bank.py:33-37): HK enables its three FPS types. */
export function countryProxyKeys(countryCode: string | null): string {
  return countryCode === 'HK' ? FPS_PROXY_TYPES.join(',') : '';
}

/** `_compute_display_qr_setting` (res_bank.py:39-43): HK accounts show the QR settings. */
export function displayQrSetting(countryCode: string | null): boolean {
  return countryCode === 'HK';
}

/**
 * `_check_hk_proxy` (res_bank.py:16-27): a HK account's FPS type must be
 * id/mobile/email, 'none' or unset, and its value must fit the type. Returns
 * Odoo's ValidationError message for one account; the caller raises it.
 */
export function checkHkProxy(
  bank: Pick<HkPartnerBank, 'countryCode' | 'proxyType' | 'proxyValue' | 'accountNumber'>,
): string | null {
  if (bank.countryCode !== 'HK') {
    return null;
  }
  const accountNumber = bank.accountNumber ?? 'False';
  const proxyType = bank.proxyType;
  if (proxyType != null && !CONSTRAINT_PROXY_TYPES.has(proxyType)) {
    return `The FPS Type must be either ID, Mobile or Email to generate a FPS QR code for account number ${accountNumber}.`;
  }
  if (
    proxyType === 'id' &&
    (!bank.proxyValue || ![7, 9].includes(codePointLength(bank.proxyValue)))
  ) {
    return `Invalid FPS ID! Please enter a valid FPS ID with length 7 or 9 for account number ${accountNumber}.`;
  }
  if (proxyType === 'mobile' && (!bank.proxyValue || !MOBILE_RE.test(bank.proxyValue))) {
    return `Invalid Mobile! Please enter a valid mobile number with format +852-67891234 for account number ${accountNumber}.`;
  }
  if (proxyType === 'email' && (!bank.proxyValue || !EMAIL_RE.test(bank.proxyValue))) {
    return `Invalid Email! Please enter a valid email address for account number ${accountNumber}.`;
  }
  return null;
}

/**
 * `_get_merchant_account_info` (res_bank.py:47-61), HK branch: tag 26 with the
 * FPS GUID (tag 0) and the proxy type (tag 2/3/4) plus proxy value. Odoo indexes
 * the mapping with proxy_type, so an unsupported type raises KeyError; here it
 * raises a typed HkPortError. Non-HK accounts fall back to the base hook's
 * (None, None), modelled as null.
 */
export function hkMerchantAccountInfo(
  bank: Pick<HkPartnerBank, 'countryCode' | 'proxyType' | 'proxyValue'>,
): EmvField | null {
  if (bank.countryCode !== 'HK') {
    return null;
  }
  const fpsType = PROXY_TYPE_TO_FPS[bank.proxyType ?? ''];
  if (fpsType === undefined) {
    throw new HkPortError(
      'unsupported_fps_proxy_type',
      `unsupported_fps_proxy_type: KeyError: ${String(bank.proxyType)}`,
    );
  }
  return [26, serialize(0, FPS_GUID) + serialize(fpsType, bank.proxyValue)];
}

/**
 * `_get_additional_data_field` (res_bank.py:63-66): HK puts the (already
 * sanitized) reference in tag 5 of the additional data field; other countries
 * fall back to the base hook's None.
 */
export function hkAdditionalDataField(
  bank: Pick<HkPartnerBank, 'countryCode'>,
  comment: string,
): string | null {
  return bank.countryCode === 'HK' ? serialize(5, comment) : null;
}

/**
 * `_get_qr_vals` for 'emv_qr' (account_qr_code_emv/res_bank.py:113-121) with the
 * HK hooks: the base vals list, HK merchant account information and HK
 * additional data field, serialized and closed by the CRC-16.
 */
export function buildHkEmvQrPayload(input: HkEmvQrInput): string {
  const payload = getQrVals({
    qrMethod: 'emv_qr',
    bank: input.bank,
    amount: input.amount,
    currency: input.currency,
    freeCommunication: input.freeCommunication,
    structuredCommunication: input.structuredCommunication,
    merchantAccountInfo: hkMerchantAccountInfo(input.bank),
    getAdditionalDataField: (comment) => hkAdditionalDataField(input.bank, comment),
  });
  if (payload === null) {
    throw new Error("qrMethod 'emv_qr' always yields a payload");
  }
  return payload;
}

/**
 * `_get_error_messages_for_qr` (res_bank.py:68-74): a HK FPS QR code needs HKD
 * or CNY. Non-HK accounts return the base EMV message (or null for a non-EMV
 * method), as Odoo delegates to super().
 */
export function hkQrErrorMessage(input: HkQrCheckInput): string | null {
  if (input.qrMethod === 'emv_qr' && input.bank.countryCode === 'HK') {
    if (!FPS_QR_CURRENCIES.has(input.currency.name)) {
      return "Can't generate a FPS QR code with a currency other than HKD or CNY.";
    }
    return null;
  }
  return getErrorMessagesForQr(input.qrMethod, input.bank);
}

/**
 * `_check_for_qr_code_errors` (res_bank.py:76-80), HK branch, in Odoo's check
 * order, then the base EMV checks. Returns the first message or null; the
 * caller decides whether to raise or skip (invoice `_generate_qr_code`).
 */
export function checkHkQrCode(input: HkQrCheckInput): string | null {
  const { bank } = input;
  if (
    input.qrMethod === 'emv_qr' &&
    bank.countryCode === 'HK' &&
    !FPS_PROXY_TYPE_SET.has(bank.proxyType ?? '')
  ) {
    return 'The FPS Type must be either ID, Mobile or Email to generate a FPS QR code.';
  }
  // The base check reads `_get_merchant_account_info` only in its EMV branch,
  // so the HK hook must not run (and raise) for another method.
  const isEmv = input.qrMethod === 'emv_qr';
  return checkForQrCodeErrors({
    qrMethod: input.qrMethod,
    bank,
    merchantAccountInfo:
      isEmv && bank.countryCode === 'HK' ? hkMerchantAccountInfo(bank) : undefined,
  });
}
