/**
 * QRIS decisions on res.partner.bank
 * (odoo-old/addons/l10n_id/models/res_bank.py:28-133).
 *
 * Only the pure decisions are ported: the QR method entry, the user-facing
 * checks, QR reuse and the QR generation parameters. The API call, the ORM
 * transaction record and the QR image rendering stay in the ledger as gaps.
 */

/** One `_get_available_qr_methods` entry: (key, label, sequence). */
export type IdQrMethodEntry = readonly [key: string, label: string, sequence: number];

/** `rslt.append(('id_qr', _("QRIS"), 40))` (res_bank.py:34-39). */
export const ID_QR_METHOD: IdQrMethodEntry = ['id_qr', 'QRIS', 40];

/** The base method list with the Indonesian QRIS method appended, in Odoo order. */
export function idQrMethodEntries(
  baseMethods: readonly IdQrMethodEntry[],
): readonly IdQrMethodEntry[] {
  return [...baseMethods, ID_QR_METHOD];
}

export interface IdQrErrorInput {
  readonly qrMethod: string;
  /** `self.country_code` of the bank account's country. */
  readonly countryCode: string | null;
  /** `currency.name`. */
  readonly currencyName: string | null;
  readonly hasApiKey: boolean;
  readonly hasMerchantId: boolean;
}

/**
 * `_get_error_messages_for_qr` ID branch (res_bank.py:41-52): country first,
 * then currency, then the API credentials. Returns null when the ID branch has
 * no error, and for every other method (the base module owns them; its
 * dispatch is not modelled). The English source string is returned untranslated.
 */
export function idQrErrorMessage(input: IdQrErrorInput): string | null {
  if (input.qrMethod !== 'id_qr') return null;
  if (input.countryCode !== 'ID') {
    return 'You cannot generate a QRIS QR code with a bank account that is not in Indonesia.';
  }
  if (input.currencyName !== 'IDR') {
    return 'You cannot generate a QRIS QR code with a currency other than IDR';
  }
  if (!(input.hasApiKey && input.hasMerchantId)) {
    return "To use QRIS QR code, Please setup the QRIS API Key and Merchant ID on the bank's configuration";
  }
  return null;
}

/**
 * `_check_for_qr_code_errors` ID branch (res_bank.py:54-60): a zero or unset
 * amount is rejected (Python falsiness for numbers), then the base checks
 * run (not ported).
 */
export function checkIdQrCode(qrMethod: string, amount: number | null): string | null {
  if (qrMethod === 'id_qr' && (amount === null || amount === 0)) {
    return 'The amount must be set to generate a QR code.';
  }
  return null;
}

export interface IdQrisLatestTransaction {
  readonly amount: number;
  readonly createdAt: Date;
  readonly content: string;
}

export interface IdQrisReuseInput {
  readonly latest: IdQrisLatestTransaction | null;
  /** Requested amount; Odoo compares `qris_amount == int(amount)`. */
  readonly amount: number;
  readonly now: Date;
  /** `qris_max_reuse_seconds` context value; Odoo defaults to 1500 (25 minutes). */
  readonly maxReuseSeconds?: number;
}

/**
 * The QR content to reuse, or null when a new QR must be requested
 * (res_bank.py:73-85). Reuse requires the same truncated amount and an age
 * strictly below the reuse window (QRIS codes live 30 minutes; 25 minutes
 * leaves margin).
 */
export function idQrisReusableContent(input: IdQrisReuseInput): string | null {
  const latest = input.latest;
  if (latest === null) return null;
  if (latest.amount !== Math.trunc(input.amount)) return null;
  const maxReuseSeconds = input.maxReuseSeconds ?? 1500;
  const ageSeconds = (input.now.getTime() - latest.createdAt.getTime()) / 1000;
  return ageSeconds < maxReuseSeconds ? latest.content : null;
}

export interface IdQrCodeGenerationParamsInput {
  readonly qrMethod: string;
  /** `is_online_qr` context: QR generation is forced from the portal only. */
  readonly isOnlineQr: boolean;
  /** The value `_get_qr_vals` returned (QRIS content). */
  readonly qrValue: string;
}

/** `_get_qr_code_generation_params` ID branch, keyed like Odoo (res_bank.py:121-133). */
export type IdQrCodeGenerationParams =
  | {
      readonly barcode_type: 'QR';
      readonly quiet: 0;
      readonly width: 120;
      readonly height: 120;
      readonly value: string;
    }
  | Record<string, never>;

export function idQrCodeGenerationParams(
  input: IdQrCodeGenerationParamsInput,
): IdQrCodeGenerationParams {
  if (input.qrMethod !== 'id_qr') return {};
  if (!input.isOnlineQr) return {};
  return {
    barcode_type: 'QR',
    quiet: 0,
    width: 120,
    height: 120,
    value: input.qrValue,
  };
}
