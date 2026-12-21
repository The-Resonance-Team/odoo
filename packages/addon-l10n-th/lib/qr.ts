// Pure port of the Thailand PromptPay QR behavior.
//
// Source: odoo-old/addons/l10n_th/models/res_bank.py (Odoo 20 @
// 67611077d3ee), on top of account_qr_code_emv/models/res_bank.py.
// Recordsets, ORM fields, the constraint trigger and image rendering stay in
// the caller: these functions decide the payload string, a computed value,
// or the message Odoo would raise.
import {
  getQrVals,
  serialize,
  type EmvCurrency,
  type EmvField,
  type EmvPartner,
} from '@odoo/addon-account-qr-code-emv';

/** The three Thailand identifiers added to the proxy_type selection (:12-16). */
export const TH_PROXY_TYPES = ['ewallet_id', 'merchant_tax_id', 'mobile'] as const;
export type ThProxyType = (typeof TH_PROXY_TYPES)[number];

const TH_PROXY_TYPE_SET: ReadonlySet<string> = new Set(TH_PROXY_TYPES);
// _check_th_proxy also accepts the base 'none' and an unset value.
const TH_CONSTRAINT_PROXY_TYPES: ReadonlySet<string> = new Set([...TH_PROXY_TYPES, 'none']);

const TAX_ID_RE = /^[0-9]{13}$/;
const MOBILE_RE = /^[0-9]{10}$/;

export interface ThBankAccount {
  /** `country_code` (country_id.code). */
  readonly countryCode: string | null;
  /** `proxy_type` selection; 'none' is Odoo's default. */
  readonly proxyType: string | null;
  readonly proxyValue: string | null;
  /** Only used in constraint messages. */
  readonly accountNumber?: string | null;
}

export interface ThQrPartnerBank extends ThBankAccount {
  readonly partner?: EmvPartner | null;
  readonly includeReference?: boolean;
}

/**
 * `_check_th_proxy` (:18-36): the Thailand QR type must be an e-wallet id,
 * a merchant Tax ID or a mobile number (or none/unset), and the Tax ID is 13
 * digits while the mobile number is 10. Returns Odoo's ValidationError
 * message for one account, in Odoo's check order; the caller raises it.
 */
export function checkThProxy(bank: ThBankAccount): string | null {
  if (bank.countryCode !== 'TH') {
    return null;
  }
  if (bank.proxyType != null && !TH_CONSTRAINT_PROXY_TYPES.has(bank.proxyType)) {
    return (
      'The QR Code Type must be either Ewallet ID, Merchant Tax ID or Mobile Number ' +
      'to generate a Thailand Bank QR code for account number ' +
      `${bank.accountNumber ?? 'False'}.`
    );
  }
  if (
    bank.proxyType === 'merchant_tax_id' &&
    (!bank.proxyValue || !TAX_ID_RE.test(bank.proxyValue))
  ) {
    return (
      'The Merchant Tax ID must be in the format 1234567890123 for account number ' +
      `${bank.accountNumber ?? 'False'}.`
    );
  }
  if (bank.proxyType === 'mobile' && (!bank.proxyValue || !MOBILE_RE.test(bank.proxyValue))) {
    return (
      'The Mobile Number must be in the format 0812345678 for account number ' +
      `${bank.accountNumber ?? 'False'}.`
    );
  }
  return null;
}

/**
 * `_get_emv_qr_code_names` (:38-40): the TH contribution is the
 * "PromptPay QR Code" name; other localizations contribute their own names.
 */
export function emvQrCodeName(countryCode: string | null): string | undefined {
  return countryCode === 'TH' ? 'PromptPay QR Code' : undefined;
}

/** `_compute_country_proxy_keys` (:42-46): TH enables its three identifier types. */
export function countryProxyKeys(countryCode: string | null): string {
  return countryCode === 'TH' ? TH_PROXY_TYPES.join(',') : '';
}

/** `_compute_display_qr_setting` (:48-52): TH accounts show the QR settings. */
export function displayQrSetting(countryCode: string | null): boolean {
  return countryCode === 'TH';
}

// _get_merchant_account_info proxy_type_mapping (:58-62).
const PROXY_TYPE_TO_SERVICE: Readonly<Record<string, number>> = {
  mobile: 1,
  merchant_tax_id: 2,
  ewallet_id: 3,
};

/**
 * `_get_merchant_account_info` (:54-67), TH branch: tag 29 with the PromptPay
 * application id and the identifier. A mobile number replaces its leading 0
 * by 66 and is left-padded to 13 digits ('0812345678' -> '0066812345678').
 * Null when the account is not Thai or the type is not mappable; Odoo would
 * raise a KeyError for the latter, which its error check prevents.
 */
export function thMerchantAccountInfo(bank: ThBankAccount): EmvField | null {
  if (bank.countryCode !== 'TH') {
    return null;
  }
  const service = bank.proxyType === null ? undefined : PROXY_TYPE_TO_SERVICE[bank.proxyType];
  if (service === undefined) {
    return null;
  }
  const proxyValue =
    bank.proxyType === 'mobile'
      ? (bank.proxyValue ?? '').replace(/^0/, '66').padStart(13, '0')
      : (bank.proxyValue ?? '');
  return [29, serialize(0, 'A000000677010111') + serialize(service, proxyValue)];
}

export interface ThQrInput {
  readonly bank: ThQrPartnerBank;
  readonly amount: number;
  readonly currency: EmvCurrency;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
}

/**
 * The TH override of `_get_qr_vals` for 'emv_qr': the base field list with
 * the TH merchant account information. Returns null for another QR method.
 */
export function buildThEmvQrPayload(
  input: ThQrInput & { readonly qrMethod: string },
): string | null {
  return getQrVals({
    bank: input.bank,
    amount: input.amount,
    currency: input.currency,
    freeCommunication: input.freeCommunication,
    structuredCommunication: input.structuredCommunication,
    qrMethod: input.qrMethod,
    merchantAccountInfo: thMerchantAccountInfo(input.bank),
  });
}

/**
 * `_get_error_messages_for_qr` (:69-76): a TH bank needs THB. The message
 * keeps Odoo's source text ("PayNow", a copy-paste in Odoo). Non-TH accounts
 * return null here: another localization or the base module owns them.
 */
export function thQrErrorMessage(
  qrMethod: string,
  bank: ThBankAccount,
  currencyName: string,
): string | null {
  if (qrMethod === 'emv_qr' && bank.countryCode === 'TH') {
    if (currencyName !== 'THB') {
      return "Can't generate a PayNow QR code with a currency other than THB.";
    }
    return null;
  }
  return null;
}

/**
 * `_check_for_qr_code_errors` (:78-84), TH branch, in Odoo's check order.
 * Returns the first message or null; the caller decides whether to raise or
 * silently skip. The base missing-city/identifier checks run afterwards and
 * belong to addon-account-qr-code-emv.
 */
export function checkThQrCode(qrMethod: string, bank: ThBankAccount): string | null {
  if (qrMethod === 'emv_qr' && bank.countryCode === 'TH') {
    if (bank.proxyType === null || !TH_PROXY_TYPE_SET.has(bank.proxyType)) {
      return (
        'The PayNow Type must be either Ewallet ID, Merchant Tax ID or Mobile Number ' +
        'to generate a Thailand Bank QR code'
      );
    }
  }
  return null;
}
