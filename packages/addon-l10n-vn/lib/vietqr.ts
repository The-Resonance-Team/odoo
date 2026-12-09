// Pure port of the Vietnam EMV VietQR behavior.
//
// Source: odoo-old/addons/l10n_vn/models/res_bank.py (Odoo 20 @
// 67611077d3ee), on top of account_qr_code_emv/models/res_bank.py.
// Recordsets, ORM fields, the invoice view and image rendering stay in the
// caller: these functions decide the payload string, a computed value, or
// the message Odoo would raise.
import { isCurrencyZero } from '@odoo/pkg-currency';

import { crc16, currencyCode, serialize, truncateCodePoints, type QrField } from './emv';

export interface VnPartner {
  readonly name: string | null;
  readonly city: string | null;
  /** `state_id.name`; only used when city is empty. */
  readonly stateName?: string | null;
}

export interface VnPartnerBank {
  /** `country_code` (country_id.code). */
  readonly countryCode: string | null;
  readonly bankBic: string | null;
  /** `proxy_type` selection; 'none' is Odoo's default. */
  readonly proxyType: string | null;
  readonly proxyValue: string | null;
  readonly includeReference: boolean;
  /** Only used in constraint messages. */
  readonly accountNumber?: string | null;
  readonly partner?: VnPartner | null;
}

export interface VnQrCurrency {
  readonly name: string;
  /** `res.currency.rounding`; VND is 1.0 in Odoo base data. */
  readonly rounding: number;
}

export interface VnEmvQrInput {
  readonly bank: VnPartnerBank;
  readonly amount: number;
  readonly currency: VnQrCurrency;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
}

export interface VnQrCheckInput {
  readonly bank: VnPartnerBank;
  readonly currency: VnQrCurrency;
  readonly qrMethod: string;
}

// _get_merchant_account_info proxy_type_mapping (l10n_vn/res_bank.py:42-47).
const PROXY_TYPE_TO_SERVICE: Readonly<Record<string, string>> = {
  merchant_id: 'QRPUSH',
  payment_service: 'QRPUSH',
  atm_card: 'QRIBFTTC',
  bank_acc: 'QRIBFTTA',
};

// The four VietQR identifier types added to the proxy_type selection.
const VN_PROXY_TYPES = ['merchant_id', 'payment_service', 'atm_card', 'bank_acc'] as const;
const VN_PROXY_TYPE_SET: ReadonlySet<string> = new Set(VN_PROXY_TYPES);
// _check_vn_proxy also accepts the base 'none' and an unset value.
const VN_CONSTRAINT_PROXY_TYPES: ReadonlySet<string> = new Set([...VN_PROXY_TYPES, 'none']);

/**
 * `_get_emv_qr_code_names` (res_bank.py:25-27): the VN contribution is the
 * "VietQR Code" name; other localizations contribute their own names.
 */
export function emvQrCodeName(countryCode: string | null): string | undefined {
  return countryCode === 'VN' ? 'VietQR Code' : undefined;
}

/** `_compute_country_proxy_keys` (:29-33): VN enables its four identifier types. */
export function countryProxyKeys(countryCode: string | null): string {
  return countryCode === 'VN' ? VN_PROXY_TYPES.join(',') : '';
}

/** `_compute_display_qr_setting` (:35-38): VN accounts show the QR settings. */
export function displayQrSetting(countryCode: string | null): boolean {
  return countryCode === 'VN';
}

/**
 * `_check_vn_proxy` (:19-23): a VN account's QR type must be one of the four
 * VietQR identifiers, 'none' or unset. Returns Odoo's ValidationError message
 * for one account; the caller raises it.
 */
export function checkVnProxy(
  bank: Pick<VnPartnerBank, 'countryCode' | 'proxyType' | 'accountNumber'>,
): string | null {
  if (bank.countryCode !== 'VN') {
    return null;
  }
  const proxyType = bank.proxyType;
  if (proxyType == null || VN_CONSTRAINT_PROXY_TYPES.has(proxyType)) {
    return null;
  }
  return (
    'The QR Code Type must be either Merchant ID, ATM Card Number or Bank Account ' +
    'to generate a Vietnam Bank QR code for account number ' +
    (bank.accountNumber ?? 'False') +
    '.'
  );
}

/**
 * `_remove_accents` (account_qr_code_emv/res_bank.py:38-39): Odoo's NFKD
 * decomposition without combining marks, then Vietnamese đ/Đ to d/D.
 */
export function removeVietnameseAccents(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').replaceAll('Đ', 'D');
}

/**
 * `_get_merchant_account_info` (:40-61), VN branch: tag 38 with the VietQR
 * payment network (BIC, proxy value) and the proxy type's service code.
 * Returns null where Odoo falls back to the base method's (None, None).
 */
function merchantAccountInfo(bank: VnPartnerBank): QrField | null {
  const proxyType = bank.proxyType;
  const service = proxyType == null ? undefined : PROXY_TYPE_TO_SERVICE[proxyType];
  if (bank.countryCode !== 'VN' || service === undefined) {
    return null;
  }
  const paymentNetwork = serialize(0, bank.bankBic) + serialize(1, bank.proxyValue);
  return [38, serialize(0, 'A000000727') + serialize(1, paymentNetwork) + serialize(2, service)];
}

/**
 * `_get_additional_data_field` (:63-67): VN keeps only letters, digits,
 * space, underscore, backslash, hyphen and dot inside tag 8; the base method
 * returns None.
 */
function additionalDataField(bank: VnPartnerBank, comment: string): string | null {
  if (bank.countryCode !== 'VN') {
    return null;
  }
  return serialize(8, comment.replace(/[^a-zA-Z0-9 _\\\-.]+/g, ''));
}

// account_qr_code_emv/res_bank.py:120 sanitizes the communication first.
const UNSAFE_COMMENT = /[^ A-Za-z0-9_@.\\/#&+-]+/g;

/**
 * account_qr_code_emv/res_bank.py:110-113: a zero amount is omitted; an
 * integral float is stringified without its decimal part (JS already prints
 * 100.0 as "100").
 */
function amountField(amount: number, currency: VnQrCurrency): number | null {
  return isCurrencyZero(amount, currency.rounding) ? null : amount;
}

/**
 * `_get_qr_code_vals_list` (:69-74 plus account_qr_code_emv:108-131): the
 * ordered EMVCo fields. VN replaces the merchant city with the accent-free
 * city, else the state name, both cut at 15 code points.
 */
function qrCodeValsList(input: VnEmvQrInput): QrField[] {
  const { bank } = input;
  const partner = bank.partner;
  const merchant = merchantAccountInfo(bank);
  const merchantName = partner?.name
    ? truncateCodePoints(removeVietnameseAccents(partner.name), 25)
    : 'NA';
  const comment = input.structuredCommunication || input.freeCommunication || '';
  const sanitized = removeVietnameseAccents(comment).replace(UNSAFE_COMMENT, '');
  const additional = bank.includeReference ? additionalDataField(bank, sanitized) : null;
  const vals: QrField[] = [
    [0, '01'], // Payload Format Indicator
    [1, '12'], // Dynamic QR Code
    [merchant?.[0] ?? null, merchant?.[1] ?? null], // Merchant Account Information
    [52, '0000'], // Merchant Category Code (_get_merchant_category_code)
    [53, currencyCode(input.currency.name)], // Transaction Currency
    [54, amountField(input.amount, input.currency)], // Transaction Amount
    [58, bank.countryCode], // Country Code
    [59, merchantName], // Merchant Name
    [60, partner?.city ? truncateCodePoints(removeVietnameseAccents(partner.city), 15) : ''],
    [62, additional], // Additional Data Field
  ];
  if (bank.countryCode === 'VN') {
    const city =
      (partner?.city && truncateCodePoints(removeVietnameseAccents(partner.city), 15)) ||
      (partner?.stateName && truncateCodePoints(removeVietnameseAccents(partner.stateName), 15)) ||
      '';
    vals[8] = [60, city]; // Merchant City, with the state fallback
  }
  return vals;
}

/**
 * `_get_qr_vals` (account_qr_code_emv:88-94) for 'emv_qr': serialize every
 * field, append the CRC placeholder 6304, then the uppercase CRC-16.
 */
export function buildVnEmvQrPayload(input: VnEmvQrInput): string {
  const body =
    qrCodeValsList(input)
      .map(([tag, value]) => serialize(tag, value))
      .join('') + '6304';
  const crc = crc16(new TextEncoder().encode(body)).toString(16).padStart(4, '0').toUpperCase();
  return body + crc;
}

/**
 * `_get_error_messages_for_qr` (:76-85): for a VN bank the currency must be
 * VND and the BIC set. Non-VN accounts are other localizations' concern, so
 * they return null here rather than the base account_qr_code_emv message.
 */
export function vnQrErrorMessage(input: VnQrCheckInput): string | null {
  if (input.qrMethod !== 'emv_qr' || input.bank.countryCode !== 'VN') {
    return null;
  }
  if (input.currency.name !== 'VND') {
    return "Can't generate a Vietnamese QR banking code with a currency other than VND.";
  }
  if (!input.bank.bankBic) {
    return (
      'Missing Bank Identifier Code.\n' +
      'Please configure the Bank Identifier Code inside the bank settings.'
    );
  }
  return null;
}

/**
 * `_check_for_qr_code_errors` (:87-100), VN branch, in Odoo's check order.
 * Returns the first message or null; the caller decides whether to raise or
 * silently skip (invoice `_generate_qr_code(silent_errors=...)`).
 */
export function checkVnQrCode(input: VnQrCheckInput): string | null {
  const { bank } = input;
  if (input.qrMethod !== 'emv_qr' || bank.countryCode !== 'VN') {
    return null;
  }
  if (!bank.partner?.city && !bank.partner?.stateName) {
    return 'Missing Merchant City or State.';
  }
  if (!bank.proxyType) {
    return 'Missing Account Identifier Type.';
  }
  if (!VN_PROXY_TYPE_SET.has(bank.proxyType)) {
    return (
      `The account identifier type ${bank.proxyType} is not supported for Vietnamese partners. ` +
      'It must be either Merchant ID, ATM Card Number or Bank Account'
    );
  }
  if (!bank.proxyValue) {
    return 'Missing Identifier Value.';
  }
  if (merchantAccountInfo(bank) === null) {
    return 'Missing Merchant Account Information.';
  }
  return null;
}
