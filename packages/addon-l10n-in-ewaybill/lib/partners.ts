// Pure port of the partner helpers of l10n_in_ewaybill.
// Source: odoo-old/addons/l10n_in_ewaybill/models/l10n_in_ewaybill.py:334-386
// (Odoo 20 @ 67611077d3ee).
import { isValidGstin } from './gstin';
import type { EwaybillPartner } from './types';

/**
 * `_get_partner_state_code` (l10n_in_ewaybill.py:589-593): the partner's GST
 * state code, 99 when the partner is not Indian (or is the SEZ ship-to), and
 * `int(state_id.l10n_in_tin)` otherwise.
 *
 * Odoo's `int()` raises on a missing TIN; this throws RangeError there.
 * `gstTreatment` is `(account_move_id or partner).l10n_in_gst_treatment`.
 */
export function getPartnerStateCode(
  partner: EwaybillPartner,
  options: { readonly isToState?: boolean; readonly gstTreatment: string | null },
): number {
  const isSez = options.gstTreatment === 'special_economic_zone';
  if (partner.countryCode !== 'IN' || (options.isToState && isSez)) return 99;
  const tin = partner.state?.tin?.trim() ?? '';
  if (!/^[+-]?\d+$/.test(tin)) {
    throw new RangeError(`missing or invalid l10n_in_tin for partner ${partner.id}`);
  }
  return Number.parseInt(tin, 10);
}

/**
 * `_l10n_in_validate_partner` (l10n_in_ewaybill.py:370-386): the Indian
 * address requirements, prefixed by the partner display name when any fail.
 */
export function validatePartner(partner: EwaybillPartner): string[] {
  const messages: string[] = [];
  if (partner.countryCode === 'IN') {
    if (partner.state && !partner.state.tin) {
      messages.push(`- TIN number not set in state ${partner.state.name}`);
    }
    if (!partner.state) messages.push('- State is required');
    if (!partner.zip || !/^[0-9]{6}$/.test(partner.zip)) {
      messages.push('- Zip code required and should be 6 digits');
    }
  } else if (partner.countryCode === null) {
    messages.push('- Country is required');
  }
  if (messages.length) messages.unshift(partner.displayName);
  return messages;
}

/**
 * `_check_partners` (l10n_in_ewaybill.py:343-350): validate each distinct
 * partner of the four bill/dispatch slots. Odoo iterates a set, so its message
 * order is unspecified; this keeps first-seen order.
 */
export function checkPartners(partners: readonly EwaybillPartner[]): string[] {
  const seen = new Set<number>();
  const messages: string[] = [];
  for (const partner of partners) {
    if (seen.has(partner.id)) continue;
    seen.add(partner.id);
    messages.push(...validatePartner(partner));
  }
  return messages;
}

/**
 * `_check_transporter` (l10n_in_ewaybill.py:334-341): a transporter without a
 * valid GSTIN when the transport is not a road vehicle, and a regular vehicle
 * for ship transport.
 */
export function checkTransporter(input: {
  readonly transporter: EwaybillPartner | null;
  readonly mode: string | null;
  readonly vehicleNo: string | null;
  readonly vehicleType: string | null;
}): string[] {
  const messages: string[] = [];
  const { transporter } = input;
  if (transporter && !isValidGstin(transporter.vat) && (input.mode !== '1' || !input.vehicleNo)) {
    messages.push(`- Transporter ${transporter.name ?? ''} does not have a valid GST Number`);
  }
  if (input.mode === '4' && input.vehicleNo && input.vehicleType === 'R') {
    messages.push('- Vehicle type can not be regular when the transportation mode is ship');
  }
  return messages;
}

/**
 * `_check_pincode` (l10n_in_ewaybill.py:361-368): same dispatch and delivery
 * pincode needs an explicit distance.
 */
export function checkPincode(input: {
  readonly shipFromZip: string | null;
  readonly shipToZip: string | null;
  readonly distance: number;
}): string[] {
  if (input.shipFromZip === input.shipToZip && !input.distance) {
    return ['Set a valid distance when the dispatch and delivery pincodes are the same.'];
  }
  return [];
}

/**
 * `_check_gst_treatment` (l10n_in_ewaybill.py:416-420): the billing partner
 * must carry a GST treatment.
 */
export function checkGstTreatment(partner: EwaybillPartner): string[] {
  if (!partner.gstTreatment) return [`Set GST Treatment for in ${partner.displayName}`];
  return [];
}
