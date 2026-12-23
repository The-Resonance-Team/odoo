/**
 * Address values of a delivery-note payload, from Odoo 20
 * `l10n_gr_edi_delivery_note/models/stock_picking.py:201-250`.
 */
import { streetSplit } from '@odoo/addon-l10n-gr-edi';

/** One party (company or partner) as the address values read it. */
export interface DeliveryNoteParty {
  vat: string;
  countryCode: string | null;
  branchNumber: number | null;
  name: string;
  street: string | null;
  zip: string | null;
  city: string | null;
}

/** The address keys `_l10n_gr_edi_add_address_vals` writes. */
export interface DeliveryNoteAddressValues {
  issuer_vat_number: string;
  issuer_country: string | null;
  issuer_branch: number;
  issuer_name: string;
  issuer_street: string;
  issuer_number: string;
  issuer_postal_code: string | null;
  issuer_city: string | null;
  counterpart_vat: string;
  counterpart_country: string | null;
  counterpart_branch: number;
  counterpart_name: string;
  counterpart_street: string;
  counterpart_number: string;
  counterpart_postal_code: string | null;
  counterpart_city: string | null;
}

/**
 * Issuer and counterpart address values of a delivery note.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:201-250`
 * (`_l10n_gr_edi_add_address_vals`): every key is always written. VATs lose
 * their `EL`/`GR` substrings (plain replace, not `vat.compact`), the branch
 * number falls back to 0, both streets are split, and ZIP is copied as is. A
 * city is only kept when non-empty (`(city or '').encode(...) or None`).
 *
 * Odoo encodes names and cities to ISO-8859-7 bytes; this port keeps them as
 * Unicode strings (the encoding is a documented gap). Odoo updates the given
 * dictionary in place and returns None; this port returns the values.
 */
export function pickingAddressValues(input: {
  company: DeliveryNoteParty;
  partner: DeliveryNoteParty;
}): DeliveryNoteAddressValues {
  const issuerStreet = streetSplit(input.company.street);
  const counterpartStreet = streetSplit(input.partner.street);
  return {
    issuer_vat_number: input.company.vat.replaceAll('EL', '').replaceAll('GR', ''),
    issuer_country: input.company.countryCode,
    issuer_branch: input.company.branchNumber || 0,
    issuer_name: input.company.name,
    issuer_street: issuerStreet.streetName,
    issuer_number: issuerStreet.streetNumber,
    issuer_postal_code: input.company.zip,
    issuer_city: input.company.city || null,
    counterpart_vat: input.partner.vat.replaceAll('EL', '').replaceAll('GR', ''),
    counterpart_country: input.partner.countryCode,
    counterpart_branch: input.partner.branchNumber || 0,
    counterpart_name: input.partner.name,
    counterpart_street: counterpartStreet.streetName,
    counterpart_number: counterpartStreet.streetNumber,
    counterpart_postal_code: input.partner.zip,
    counterpart_city: input.partner.city || null,
  };
}
