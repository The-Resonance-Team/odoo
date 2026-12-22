import { SaError } from './errors';
import { floatRepr } from './float';
import { formatRiyadhDateTime } from './riyadh';

/**
 * ZATCA Phase 1 QR code and adjustment reasons, ported from
 * l10n_sa/models/zatca_mixin.py.
 *
 * The QR is the five-field TLV payload of the ZATCA Phase 1 specification
 * (zatca_mixin.py:36-59): tag 1 seller name, tag 2 VAT number, tag 3 timestamp,
 * tag 4 invoice total with VAT, tag 5 VAT total, each a one-byte tag, a one-byte
 * UTF-8 length and the UTF-8 bytes, base64-encoded.
 */

/** zatca_mixin.py:6-14 ADJUSTMENT_REASONS (value, English label). */
export interface ZatcaAdjustmentReason {
  readonly value: string;
  readonly label: string;
}

export const ADJUSTMENT_REASONS: readonly ZatcaAdjustmentReason[] = [
  {
    value: 'BR-KSA-17-reason-1',
    label:
      'Cancellation or suspension of the supplies after its occurrence either wholly or partially',
  },
  {
    value: 'BR-KSA-17-reason-2',
    label:
      'In case of essential change or amendment in the supply, which leads to the change of the VAT due',
  },
  {
    value: 'BR-KSA-17-reason-3',
    label:
      'Amendment of the supply value which is pre-agreed upon between the supplier and consumer',
  },
  { value: 'BR-KSA-17-reason-4', label: 'In case of goods or services refund' },
  {
    value: 'BR-KSA-17-reason-5',
    label: "In case of change in Seller's or Buyer's information",
  },
];

/** The invoice totals the QR embeds; account_move.py:93-98. */
export interface ZatcaTotals {
  readonly totalAmount: number;
  readonly totalTax: number;
}

export interface ZatcaQrInput {
  /** company_id.display_name. */
  readonly companyDisplayName: string;
  /** company_id.vat. */
  readonly companyVat: string;
  /** l10n_sa_confirmation_datetime as an instant (Odoo stores naive UTC). */
  readonly confirmationDatetime: Date;
  readonly totals: ZatcaTotals;
}

/** The fields _l10n_sa_is_phase_1_applicable reads (zatca_mixin.py:72-74). */
export interface ZatcaPhase1Applicability {
  readonly countryCode: string | null;
  readonly confirmationDatetime: Date | null;
  readonly companyVat: string | null;
}

/** _get_iso_format_asia_riyadh_date (zatca_mixin.py:76-77). */
export function isoFormatAsiaRiyadhDate(separator = ' '): string {
  return `%Y-%m-%d${separator}%H:%M:%S`;
}

/** get_qr_encoding (zatca_mixin.py:43-48): tag byte, length byte, UTF-8 bytes. */
export function encodeQrField(tag: number, field: string): Uint8Array {
  const bytes = new TextEncoder().encode(field);
  if (bytes.length > 255) {
    throw new SaError('user', 'qr_field_too_long', `QR field ${tag} is longer than 255 bytes`);
  }
  const out = new Uint8Array(2 + bytes.length);
  out[0] = tag;
  out[1] = bytes.length;
  out.set(bytes, 2);
  return out;
}

/** _l10n_sa_is_phase_1_applicable (zatca_mixin.py:72-74). */
export function isPhase1Applicable(input: ZatcaPhase1Applicability): boolean {
  return (
    input.countryCode === 'SA' && input.confirmationDatetime !== null && Boolean(input.companyVat)
  );
}

/**
 * _l10n_sa_build_qr (zatca_mixin.py:36-59): the base64 TLV payload. Totals are
 * absolute values formatted like float_repr(..., 2) and the timestamp is the
 * confirmation datetime in Asia/Riyadh.
 */
export function buildZatcaPhase1Qr(input: ZatcaQrInput): string {
  const timestamp = formatRiyadhDateTime(input.confirmationDatetime, 'T');
  const parts = [
    encodeQrField(1, input.companyDisplayName),
    encodeQrField(2, input.companyVat),
    encodeQrField(3, timestamp),
    encodeQrField(4, floatRepr(Math.abs(input.totals.totalAmount), 2)),
    encodeQrField(5, floatRepr(Math.abs(input.totals.totalTax), 2)),
  ];
  const total = parts.reduce((size, part) => size + part.length, 0);
  const payload = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    payload.set(part, offset);
    offset += part.length;
  }
  return Buffer.from(payload).toString('base64');
}

/** _compute_qr_code_str (zatca_mixin.py:61-66): null where Odoo stores False. */
export function computeQrCodeStr(input: ZatcaQrInput & ZatcaPhase1Applicability): string | null {
  return isPhase1Applicable(input) ? buildZatcaPhase1Qr(input) : null;
}

/** The base _compute_show_l10n_sa_reason default (zatca_mixin.py:68-70). */
export function defaultShowL10nSaReason(): boolean {
  return false;
}
