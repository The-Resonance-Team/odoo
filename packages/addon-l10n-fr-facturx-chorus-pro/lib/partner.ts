// Port of the partner values the Chorus Pro export reads and of the
// additional-identifier getter of Odoo 20.
// Source: odoo-old/odoo/addons/base/models/res_partner.py:1700-1705
//         odoo-old/addons/account_edi_ubl_cii/models/account_edi_xml_ubl_bis3.py:14,52-58,85-86
//         odoo-old/addons/l10n_fr_facturx_chorus_pro/models/account_edi_xml_ubl_bis3.py:14,52-58,85-86
//
// Odoo recordsets are absent here: a partner is reduced to the plain values
// the export reads, with the caller resolving commercial_partner_id.

import type { RoutingIdentifierRef } from '@odoo/addon-account-edi-ubl-cii';

/** res.partner.additional_identifiers, a JSON dict of identifier type to value. */
export type AdditionalIdentifiers = Readonly<Record<string, string>>;

/**
 * The partner values the Chorus Pro export reads: the routing identifier
 * fields, the related country code, the VAT, the name and the additional
 * identifiers JSON.
 */
export interface ChorusProPartnerRef extends RoutingIdentifierRef {
  readonly name?: string | null;
  readonly countryCode?: string | null;
  readonly vat?: string | null;
  readonly additionalIdentifiers?: AdditionalIdentifiers | null;
}

/**
 * _get_additional_identifier (res_partner.py:1700-1705): one entry of the
 * additional-identifiers JSON, or None. Odoo returns None for an empty
 * recordset; the port receives null identifiers instead.
 */
export function getAdditionalIdentifier(
  identifiers: AdditionalIdentifiers | null | undefined,
  identifierType: string,
): string | null {
  return identifiers?.[identifierType] ?? null;
}
