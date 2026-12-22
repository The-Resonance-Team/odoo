import {
  checkForQrCodeErrors,
  getErrorMessagesForQr,
  getQrVals,
  serialize,
} from '@odoo/addon-account-qr-code-emv';
import type { EmvBank, EmvCurrency, EmvField } from '@odoo/addon-account-qr-code-emv';

import { SgError } from './errors';

/**
 * PayNow (Singapore) QR helpers of l10n_sg/models/res_bank.py, on top of the
 * account_qr_code_emv port in @odoo/addon-account-qr-code-emv.
 *
 * Odoo returns a ValidationError message from a constraint or an error-check
 * method; these functions return that message (null when there is none) and
 * the caller decides whether to raise. Recordsets, ORM computes and the QR
 * image stay in the caller.
 */

/** The proxy types l10n_sg adds to res.partner.bank.proxy_type (res_bank.py:10-11). */
export const SG_PROXY_TYPE_SELECTION = [
  { value: 'mobile', label: 'Mobile Number', ondelete: 'set default' },
  { value: 'uen', label: 'UEN', ondelete: 'set default' },
] as const;

/** PayNow proxy type to EMV merchant-account proxy code (res_bank.py:37-40). */
export const PAYNOW_PROXY_TYPE_CODES: Readonly<Record<string, number>> = {
  mobile: 0,
  uen: 2,
};

export function isPayNowProxyType(value: string | null | undefined): boolean {
  return value !== null && value !== undefined && value in PAYNOW_PROXY_TYPE_CODES;
}

/**
 * _get_emv_qr_code_names (res_bank.py:19-21): the SG name of the EMV QR code.
 * Undefined for another country (the base hook returns no entry).
 */
export function payNowQrCodeName(countryCode: string | null | undefined): string | undefined {
  return countryCode === 'SG' ? 'PayNow QR Code' : undefined;
}

/** _compute_country_proxy_keys (res_bank.py:23-27): SG exposes mobile,uen. */
export function payNowCountryProxyKeys(countryCode: string | null | undefined): string | undefined {
  return countryCode === 'SG' ? 'mobile,uen' : undefined;
}

/**
 * _compute_display_qr_setting (res_bank.py:29-33): true for SG. Undefined for
 * another country means the base compute (false) decides.
 */
export function payNowDisplayQrSetting(
  countryCode: string | null | undefined,
): boolean | undefined {
  return countryCode === 'SG' ? true : undefined;
}

/**
 * _check_sg_proxy constraint (res_bank.py:13-17) for one bank: the message
 * Odoo raises, or null. 'none' and unset are accepted; only another type is an
 * error. The ORM constraint trigger is not ported.
 */
export function checkPayNowProxy(input: {
  readonly countryCode: string | null | undefined;
  readonly proxyType: string | null | undefined;
  readonly accountNumber?: string | null;
}): string | null {
  if (input.countryCode !== 'SG') return null;
  const type = input.proxyType;
  if (
    type === 'mobile' ||
    type === 'uen' ||
    type === 'none' ||
    type === null ||
    type === undefined
  ) {
    return null;
  }
  return `The PayNow Type must be either Mobile or UEN to generate a PayNow QR code for account number ${input.accountNumber ?? ''}.`;
}

/**
 * _get_merchant_account_info (res_bank.py:35-49) for SG: tag 26 with the
 * SG.PAYNOW GUID, the proxy type code, the proxy value and "amount not
 * editable". [null, null] for another country models the base hook.
 */
export function payNowMerchantAccountInfo(bank: EmvBank): EmvField {
  if (bank.countryCode !== 'SG') return [null, null];
  const proxyType = bank.proxyType ?? '';
  const proxyCode = PAYNOW_PROXY_TYPE_CODES[proxyType];
  if (proxyCode === undefined) {
    throw new SgError(
      'unsupported_paynow_proxy_type',
      `unsupported_paynow_proxy_type: ${proxyType}`,
    );
  }
  return [
    26,
    [
      serialize(0, 'SG.PAYNOW'),
      serialize(1, proxyCode),
      serialize(2, bank.proxyValue ?? null),
      serialize(3, 0),
    ].join(''),
  ];
}

/** _get_additional_data_field (res_bank.py:51-54) for SG: reference tag 01. */
export function payNowAdditionalDataField(comment: string): string {
  return serialize(1, comment);
}

/**
 * _get_error_messages_for_qr (res_bank.py:56-62): for an SG EMV account only
 * SGD is accepted; another country delegates to the base messages.
 */
export function payNowErrorMessage(input: {
  readonly qrMethod: string;
  readonly bank: EmvBank | null;
  readonly currencyName: string;
}): string | null {
  if (input.qrMethod === 'emv_qr' && input.bank?.countryCode === 'SG') {
    if (input.currencyName !== 'SGD') {
      return "Can't generate a PayNow QR code with a currency other than SGD.";
    }
    return null;
  }
  return getErrorMessagesForQr(input.qrMethod, input.bank);
}

/**
 * _check_for_qr_code_errors (res_bank.py:64-68): the SG proxy-type check
 * first, then the base EMV checks (merchant info, city, proxy type, proxy
 * value) through the already-ported getErrorMessagesForQr/checkForQrCodeErrors.
 */
export function checkPayNowQrCode(input: {
  readonly qrMethod: string;
  readonly bank: EmvBank | null;
}): string | null {
  const bank = input.bank;
  if (
    input.qrMethod === 'emv_qr' &&
    bank?.countryCode === 'SG' &&
    !(bank.proxyType === 'mobile' || bank.proxyType === 'uen')
  ) {
    return 'The PayNow Type must be either Mobile Number or UEN.';
  }
  const merchantAccountInfo =
    bank && bank.countryCode === 'SG' && isPayNowProxyType(bank.proxyType)
      ? payNowMerchantAccountInfo(bank)
      : ([null, null] as EmvField);
  return checkForQrCodeErrors({
    qrMethod: input.qrMethod,
    merchantAccountInfo,
    bank,
  });
}

/**
 * _get_qr_vals (res_bank.py:35-54 plus the account_qr_code_emv base) for an SG
 * account: the whole PayNow EMVCo payload with its CRC. Odoo's test vector is
 * pinned in tests/paynow.test.ts.
 */
export function buildPayNowQrPayload(input: {
  readonly bank: EmvBank;
  readonly amount: number;
  readonly currency: EmvCurrency;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
}): string {
  const isSg = input.bank.countryCode === 'SG';
  const payload = getQrVals({
    qrMethod: 'emv_qr',
    bank: input.bank,
    amount: input.amount,
    currency: input.currency,
    freeCommunication: input.freeCommunication,
    structuredCommunication: input.structuredCommunication,
    merchantAccountInfo: isSg ? payNowMerchantAccountInfo(input.bank) : [null, null],
    getAdditionalDataField: isSg ? payNowAdditionalDataField : undefined,
  });
  if (payload === null) throw new Error('emv_qr is always available');
  return payload;
}
