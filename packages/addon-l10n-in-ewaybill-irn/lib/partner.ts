// Partner details embedded in the IRN E-waybill payload.
//
// Source: odoo-old/addons/l10n_in_ewaybill_irn/models/l10n_in_ewaybill.py
// (DispDtls/ExpShipDtls) calling
// odoo-old/addons/l10n_in_edi/models/account_move.py:438-494, and the digit
// extraction at odoo-old/addons/l10n_in/models/account_invoice.py:558-563.
// Plain values only: the ORM partner recordset is flattened into IrnPartner.

/**
 * One res.partner flattened for partner details. Every field is optional and
 * mirrors an Odoo field:
 * - `street`, `street2`, `city`, `zip`, `email`, `phone`, `vat`, `name`
 *   are the partner's own fields;
 * - `countryCode` is `country_id.code` (null when the partner has no country);
 * - `stateTin` is `state_id.l10n_in_tin` (null when no state or no TIN);
 * - `commercialPartnerName` is `commercial_partner_id.name`;
 * - `id` is the record id, used only for recordset equality.
 */
export interface IrnPartner {
  id?: number | bigint | null;
  name?: string | null;
  street?: string | null;
  street2?: string | null;
  city?: string | null;
  zip?: string | null;
  email?: string | null;
  phone?: string | null;
  vat?: string | null;
  countryCode?: string | null;
  stateTin?: string | null;
  commercialPartnerName?: string | null;
}

/** The JSON object built by `_get_l10n_in_edi_partner_details`. */
export interface IrnPartnerDetails {
  Addr1?: string;
  Addr2?: string;
  Loc?: string;
  Pin?: number | '';
  Stcd?: string;
  Em?: string;
  Ph?: string;
  POS?: string;
  LglNm?: string | null;
  GSTIN?: string;
  Nm?: string | null;
}

/** Keyword arguments of `_get_l10n_in_edi_partner_details`. */
export interface PartnerDetailsOptions {
  /** Add LglNm and GSTIN (vat or URP) instead of Nm. Defaults to true. */
  setVat?: boolean;
  /** Add Em and Ph when they match the government formats. Defaults to true. */
  setPhoneAndEmail?: boolean;
  /** Force Pin 999999, Stcd/POS 96 and GSTIN URP for a non-Indian partner. */
  isOverseas?: boolean;
  /**
   * `state_id.l10n_in_tin` of the `pos_state_id` record. Undefined means no
   * record was passed (no POS key); a string, even '', means a record was
   * passed and POS is written.
   */
  posStateTin?: string | null;
}

/**
 * `_l10n_in_extract_digits` (account_invoice.py:558-563): concatenate every
 * run of digits. Python's `\\d` also matches non-ASCII decimal digits; this
 * port only matches ASCII digits (recorded as a gap in the ledger).
 */
export function extractDigits(value: string | null | undefined): string {
  if (!value) return '';
  return (value.match(/\d+/g) ?? []).join('');
}

/**
 * Python `re.match` with an end-anchored pattern: `$` also matches just
 * before one trailing newline.
 */
function pythonMatch(pattern: RegExp, value: string): boolean {
  return pattern.test(value) || (value.endsWith('\n') && pattern.test(value.slice(0, -1)));
}

function stateCode(partner: IrnPartner): string {
  return partner.stateTin || '';
}

/**
 * `_get_l10n_in_edi_partner_details` (account_move.py:438-494): the
 * government address block. A null partner behaves like an empty recordset
 * (every field is false):
 * - Addr1/Loc are always present ('' when unset), Pin is the extracted zip
 *   digits as an integer ('' when there are none or they are all zero), Stcd
 *   is the state TIN;
 * - Addr2 only for a street2 of 3 to 100 characters;
 * - Em/Ph only for a valid email (6 to 100 characters) and a 10 to 12 digit
 *   phone;
 * - POS from posStateTin when a state record was passed;
 * - LglNm + GSTIN (vat or URP) when setVat, otherwise Nm;
 * - a non-Indian overseas partner is forced to GSTIN URP, Pin 999999,
 *   Stcd 96 and POS 96.
 */
export function getPartnerDetails(
  partner: IrnPartner | null,
  options: PartnerDetailsOptions = {},
): IrnPartnerDetails {
  const p = partner ?? {};
  const setVat = options.setVat ?? true;
  const setPhoneAndEmail = options.setPhoneAndEmail ?? true;
  const isOverseas = options.isOverseas ?? false;

  const zipDigits = extractDigits(p.zip);
  const pin = zipDigits ? Number.parseInt(zipDigits, 10) : 0;
  const details: IrnPartnerDetails = {
    Addr1: p.street || '',
    Loc: p.city || '',
    Pin: pin || '',
    Stcd: stateCode(p),
  };
  if (p.street2 && pythonMatch(/^.{3,100}$/, p.street2)) {
    details.Addr2 = p.street2;
  }
  if (setPhoneAndEmail) {
    if (
      p.email &&
      pythonMatch(/^[a-zA-Z0-9+_.-]+@[a-zA-Z0-9.-]+$/, p.email) &&
      pythonMatch(/^.{6,100}$/, p.email)
    ) {
      details.Em = p.email;
    }
    const phoneDigits = extractDigits(p.phone);
    if (p.phone && /^[0-9]{10,12}$/.test(phoneDigits)) {
      details.Ph = phoneDigits;
    }
  }
  if (options.posStateTin !== undefined) {
    details.POS = options.posStateTin || '';
  }
  if (setVat) {
    details.LglNm = p.commercialPartnerName;
    details.GSTIN = p.vat || 'URP';
  } else {
    details.Nm = p.name;
  }
  if (isOverseas && p.countryCode !== 'IN') {
    details.GSTIN = 'URP';
    details.Pin = 999999;
    details.Stcd = '96';
    details.POS = '96';
  }
  return details;
}
