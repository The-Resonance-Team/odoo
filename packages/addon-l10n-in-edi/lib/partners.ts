// Pure port of the e-invoice partner helpers.
// Sources: odoo-old/addons/l10n_in_edi/models/account_move.py:203-222,
// 439-494 and odoo-old/addons/l10n_in_edi/models/res_partner.py:10-34
// (Odoo 20 @ 67611077d3ee).
import { extractDigits } from './rounding';
import type { EdiAddress, EdiPartner, EdiState } from './types';

const EMAIL_RE = /^[a-zA-Z0-9+_.-]+@[a-zA-Z0-9.-]+$/;
const PHONE_RE = /^[0-9]{10,12}$/;

function matches(value: string, pattern: RegExp): boolean {
  return pattern.test(value);
}

export interface PartnerDetailsOptions {
  /** Odoo `set_vat`: add LglNm/GSTIN instead of Nm. */
  readonly setVat?: boolean;
  /** Odoo `set_phone_and_email`: add Em/Ph when valid. */
  readonly setPhoneAndEmail?: boolean;
  /** Odoo `is_overseas`: a non-Indian partner gets the URP/999999/96 values. */
  readonly isOverseas?: boolean;
  /** Odoo `pos_state_id`: the place-of-supply state, its TIN becomes POS. */
  readonly posState?: EdiState | null;
}

/**
 * `_get_l10n_in_edi_partner_details` (account_move.py:439-494): the address,
 * optional phone/email, POS, legal name and GSTIN of one partner. Odoo's
 * `int(zip_digits)` keeps only the digits of the zip; Python's arbitrary
 * precision is not modelled (a JavaScript number is exact below 2^53).
 */
export function getEdiPartnerDetails(
  partner: EdiPartner,
  options: PartnerDetailsOptions = {},
): EdiAddress {
  const zipDigits = extractDigits(partner.zip);
  const details: EdiAddress = {
    Addr1: partner.street || '',
    Loc: partner.city || '',
    Pin: zipDigits ? Number.parseInt(zipDigits, 10) : '',
    Stcd: partner.state?.tin || '',
  };
  if (partner.street2 && matches(partner.street2, /^.{3,100}$/)) {
    details.Addr2 = partner.street2;
  }
  if (options.setPhoneAndEmail !== false) {
    if (partner.email && matches(partner.email, EMAIL_RE) && matches(partner.email, /^.{6,100}$/)) {
      details.Em = partner.email;
    }
    const phoneDigits = extractDigits(partner.phone);
    if (partner.phone && matches(phoneDigits, PHONE_RE)) {
      details.Ph = phoneDigits;
    }
  }
  if (options.posState) details.POS = options.posState.tin || '';
  if (options.setVat !== false) {
    details.LglNm = partner.commercialPartnerName ?? '';
    details.GSTIN = partner.vat || 'URP';
  } else {
    details.Nm = partner.name ?? '';
  }
  if (options.isOverseas && partner.countryCode !== 'IN') {
    details.GSTIN = 'URP';
    details.Pin = 999999;
    details.Stcd = '96';
    details.POS = '96';
  }
  return details;
}

/**
 * `_l10n_in_edi_optional_field_validation` (account_move.py:203-222): email,
 * phone and street2 are not mandatory in the government schema, so invalid
 * values become chatter warnings instead of blocking the send.
 */
export function optionalFieldValidation(partner: EdiPartner): string[] {
  const messages: string[] = [];
  if (
    partner.email &&
    (!matches(partner.email, EMAIL_RE) || !matches(partner.email, /^.{6,100}$/))
  ) {
    messages.push('- Email: invalid or longer than 100 characters.');
  }
  if (partner.phone && !matches(extractDigits(partner.phone), PHONE_RE)) {
    messages.push('- Phone number: must be 10–12 digits.');
  }
  if (partner.street2 && !matches(partner.street2, /^.{3,100}$/)) {
    messages.push('- Street2: must be 3–100 characters.');
  }
  return messages;
}

/**
 * `_l10n_in_edi_strict_error_validation` (res_partner.py:10-34): the mandatory
 * address fields of the government JSON schema, as the messages Odoo would
 * have received from the API. The partner display name prefixes the list when
 * anything fails.
 */
export function strictPartnerValidation(partner: EdiPartner): string[] {
  const messages: string[] = [];
  if (!matches(partner.street || '', /^.{3,100}$/)) {
    messages.push('- Street required min 3 and max 100 characters');
  }
  if (!matches(partner.city || '', /^.{3,100}$/)) {
    messages.push('- City required min 3 and max 100 characters');
  }
  if (partner.countryCode === 'IN' && !matches(partner.state?.name || '', /^.{3,50}$/)) {
    messages.push('- State required min 3 and max 50 characters');
  }
  if (partner.countryCode === 'IN' && !matches(partner.zip || '', /^([1-9][0-9]{5})$/)) {
    messages.push('- ZIP code required 6 digits ranging from 100000 to 999999');
  }
  if (partner.countryCode === 'IN' && !matches(partner.state?.tin || '', /^(?!0+$)([0-9]{2})$/)) {
    messages.push('- State TIN Number must be exactly 2 digits.');
  }
  if (messages.length) messages.unshift(partner.displayName ?? partner.name ?? '');
  return messages;
}
