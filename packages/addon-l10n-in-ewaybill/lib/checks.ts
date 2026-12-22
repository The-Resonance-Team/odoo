// Pure port of the e-waybill validation checks.
// Sources: odoo-old/addons/l10n_in_ewaybill/models/l10n_in_ewaybill.py:319-420
// and odoo-old/addons/l10n_in/models/account_move_line.py:60-71
// (Odoo 20 @ 67611077d3ee).
import { checkGstTreatment, checkPartners, checkPincode, checkTransporter } from './partners';
import { extractDigits, isServiceHsn } from './rounding';
import type { EwaybillLine, EwaybillPartner } from './types';

/** `account.move.state` labels (account_move.py state selection). */
const MOVE_STATE_LABELS: Readonly<Record<string, string>> = {
  draft: 'Draft',
  posted: 'Posted',
  cancel: 'Cancelled',
};

/**
 * `_check_document_number` (l10n_in_ewaybill.py:388-391): 1 to 16
 * characters. Odoo's `re.match` raises on a False document number; null is
 * reported as a failed check here.
 */
export function checkDocumentNumber(documentNumber: string | null): string[] {
  if (!documentNumber || !/^.{1,16}$/.test(documentNumber)) {
    return ['Document number should be set and not more than 16 characters'];
  }
  return [];
}

/**
 * `_check_state` (l10n_in_ewaybill.py:352-359): a linked move must be posted.
 * `moveState` is null when the e-waybill has no move.
 */
export function checkState(moveState: string | null): string[] {
  if (moveState !== null && moveState !== 'posted') {
    const label = MOVE_STATE_LABELS[moveState] ?? moveState;
    return [`An E-waybill cannot be generated for a ${label} move.`];
  }
  return [];
}

/**
 * `account.move.line._l10n_in_check_invalid_hsn_code`
 * (l10n_in/models/account_move_line.py:60-71): the HSN digits must be present
 * and 4, 6 or 8 digits long.
 */
export function checkInvalidHsnCode(line: EwaybillLine): string | null {
  const hsnCode = extractDigits(line.hsnCode);
  if (!hsnCode) return `HSN code is not set in product line ${line.name ?? ''}`;
  if (!/^\d{4}$|^\d{6}$|^\d{8}$/.test(hsnCode)) {
    return `Invalid HSN Code (${hsnCode}) in product line ${line.productName || line.name || ''}`;
  }
  return null;
}

/**
 * `_check_lines` (l10n_in_ewaybill.py:393-414): at least one line with a
 * product, at least one non-service product, then a valid HSN for every
 * product line that has one.
 */
export function checkLines(lines: readonly EwaybillLine[]): string[] {
  if (!lines.some((line) => line.productId !== null)) {
    return ['Ensure that at least one line item includes a product.'];
  }
  const productLines = lines.filter((line) => line.productId !== null);
  if (productLines.every((line) => isServiceHsn(line.hsnCode))) {
    return ["You need at least one product having 'Product Type' as stockable or consumable."];
  }
  const messages: string[] = [];
  for (const line of lines) {
    if (line.displayType === 'product' && line.hsnCode && !isServiceHsn(line.hsnCode)) {
      const message = checkInvalidHsnCode(line);
      if (message) messages.push(message);
    }
  }
  return messages;
}

export interface EwaybillValidationInput {
  /** The four bill/dispatch partners, in slot order */
  readonly partners: readonly EwaybillPartner[];
  readonly documentNumber: string | null;
  readonly lines: readonly EwaybillLine[];
  /** `_get_billing_partner()` */
  readonly billingPartner: EwaybillPartner;
  readonly transporter: EwaybillPartner | null;
  readonly mode: string | null;
  readonly vehicleNo: string | null;
  readonly vehicleType: string | null;
  /** `account_move_id.state`; null when no move is linked */
  readonly moveState: string | null;
  readonly shipFromZip: string | null;
  readonly shipToZip: string | null;
  readonly distance: number;
}

/**
 * `_check_configuration` (l10n_in_ewaybill.py:319-332): every check in Odoo's
 * method order, concatenated.
 */
export function checkConfiguration(input: EwaybillValidationInput): string[] {
  return [
    ...checkPartners(input.partners),
    ...checkDocumentNumber(input.documentNumber),
    ...checkLines(input.lines),
    ...checkGstTreatment(input.billingPartner),
    ...checkTransporter({
      transporter: input.transporter,
      mode: input.mode,
      vehicleNo: input.vehicleNo,
      vehicleType: input.vehicleType,
    }),
    ...checkState(input.moveState),
    ...checkPincode({
      shipFromZip: input.shipFromZip,
      shipToZip: input.shipToZip,
      distance: input.distance,
    }),
  ];
}
