// Pure port of the Cambodia KHQR/Bakong payload behavior.
//
// Source: odoo-old/addons/l10n_kh/models/res_bank.py (Odoo 20 @
// 67611077d3ee), on top of account_qr_code_emv/models/res_bank.py. Recordsets,
// ORM fields, the invoice view and image rendering stay in the caller: these
// functions decide the payload string or one field of it.
import {
  crc16,
  getQrCodeValsList,
  serialize,
  type EmvBank,
  type EmvCurrency,
  type EmvField,
} from '@odoo/addon-account-qr-code-emv';

/** The two Bakong identifier types added to `proxy_type` (res_bank.py:12-18). */
export const KH_PROXY_TYPES = ['bakong_id_solo', 'bakong_id_merchant'] as const;

/** One Bakong identifier type. */
export type KhProxyType = (typeof KH_PROXY_TYPES)[number];

/** The two types as a set, for membership tests. */
export const KH_PROXY_TYPE_SET: ReadonlySet<string> = new Set(KH_PROXY_TYPES);

/** A month in milliseconds, the expiry Odoo adds to every KHQR code (:39). */
export const KHQR_EXPIRY_MS = 1000 * 60 * 60 * 24 * 30;

/**
 * A partner bank as the KHQR methods read it. `proxyType` null models Odoo's
 * False empty value; `merchantId` is `l10n_kh_merchant_id` (:19) and
 * `bankName` the related bank name used inside tag 30.
 */
export interface KhPartnerBank extends EmvBank {
  readonly merchantId?: string | null;
  readonly bankName?: string | null;
}

/** A currency as KHQR reads it: name plus rounding. */
export type KhQrCurrency = EmvCurrency;

/** Everything one KHQR payload needs, including the clock. */
export interface KhEmvQrInput {
  readonly bank: KhPartnerBank;
  readonly amount: number;
  readonly currency: KhQrCurrency;
  readonly freeCommunication?: string | null;
  readonly structuredCommunication?: string | null;
  /** Milliseconds since the epoch; Odoo reads time.time_ns() here (:36-39). */
  readonly nowMs: number;
}

/**
 * `_get_merchant_account_info` (res_bank.py:60-71): tag 29 for a solo Bakong
 * account (identifier under sub-tag 0), tag 30 for a corporate one
 * (identifier, merchant id, bank name under sub-tags 0, 1, 2). Any other case
 * falls back to the base hook's `(None, None)`, modelled as `[null, null]`.
 */
export function khMerchantAccountInfo(bank: KhPartnerBank): EmvField {
  if (bank.countryCode === 'KH') {
    if (bank.proxyType === 'bakong_id_solo') {
      return [29, serialize(0, bank.proxyValue ?? null)];
    }
    if (bank.proxyType === 'bakong_id_merchant') {
      const info = [
        serialize(0, bank.proxyValue ?? null),
        serialize(1, bank.merchantId ?? null),
        serialize(2, bank.bankName ?? null),
      ].join('');
      return [30, info];
    }
  }
  return [null, null];
}

/**
 * `_get_additional_data_field` (res_bank.py:73-76): for a KH account the
 * comment goes under sub-tag 1 of field 62; otherwise the base hook returns
 * None.
 */
export function khAdditionalDataField(countryCode: string | null, comment: string): string | null {
  return countryCode === 'KH' ? serialize(1, comment) : null;
}

/**
 * `_get_merchant_category_code` (res_bank.py:78-81): KH uses '0001';
 * otherwise the base hook's '0000'.
 */
export function khMerchantCategoryCode(countryCode: string | null): string {
  return countryCode === 'KH' ? '0001' : '0000';
}

/**
 * The tag-99 timestamp/expiry value of `_get_qr_code_vals_list`
 * (res_bank.py:34-42): sub-tag 00 holds the creation time, sub-tag 01 the
 * expiry one month later, each with its own two-digit length.
 *
 * Odoo calls time.time_ns() twice; this function takes one `nowMs` so the
 * output is deterministic, which differs only when the two Odoo reads straddle
 * a millisecond boundary.
 */
export function khTimestampField(nowMs: number): string {
  const timestamp = String(Math.trunc(nowMs));
  const expiry = String(Math.trunc(nowMs) + KHQR_EXPIRY_MS);
  return `00${timestamp.length}${timestamp}01${expiry.length}${expiry}`;
}

/**
 * `_get_qr_code_vals_list` (res_bank.py:32-43 plus the base list): the base
 * ordered EMVCo fields with the KH overrides, then tag 99 for a KH account.
 */
export function khQrCodeValsList(input: KhEmvQrInput): EmvField[] {
  const { bank } = input;
  const vals = getQrCodeValsList({
    bank,
    amount: input.amount,
    currency: input.currency,
    freeCommunication: input.freeCommunication,
    structuredCommunication: input.structuredCommunication,
    merchantAccountInfo: khMerchantAccountInfo(bank),
    merchantCategoryCode: khMerchantCategoryCode(bank.countryCode),
    getAdditionalDataField: (comment) => khAdditionalDataField(bank.countryCode, comment),
  });
  if (bank.countryCode === 'KH') {
    vals.push([99, khTimestampField(input.nowMs)]);
  }
  return vals;
}

/**
 * `_get_qr_vals` for 'emv_qr' (account_qr_code_emv/res_bank.py:111-120) over
 * the KH field list: serialize every field, append the CRC placeholder 6304,
 * then the uppercase 4-digit CRC-16/CCITT-FALSE.
 */
export function buildKhEmvQrPayload(input: KhEmvQrInput): string {
  const body =
    khQrCodeValsList(input)
      .map(([tag, value]) => serialize(tag, value))
      .join('') + '6304';
  const crc = crc16(new TextEncoder().encode(body));
  return body + crc.toString(16).padStart(4, '0').toUpperCase();
}
