// Source: odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py:65-89
// and odoo-old/odoo/addons/base/models/res_partner.py:942-945 (_compute_has_vat).
//
// The partner record is plain values; `_get_preferred_routing_identifier_vals`
// is resolved by the caller (its selection is not ported).

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';

export interface PintAnzRoutingIdentifier {
  readonly scheme: string;
  readonly value: string;
}

export interface PintAnzPartyLegalEntityInput {
  /** `commercial_partner.country_id.code`. */
  readonly countryCode?: string | null;
  /** `commercial_partner.name`. */
  readonly name?: string | null;
  /** `commercial_partner.vat`. */
  readonly vat?: string | null;
  /** `partner._get_preferred_routing_identifier_vals()`, when it returns one. */
  readonly routingIdentifier?: PintAnzRoutingIdentifier | null;
}

/**
 * _compute_has_vat (res_partner.py:942-945): a VAT is set when it is non-empty
 * and not one of the void markers.
 */
export function partnerHasVat(vat: string | null | undefined): boolean {
  return Boolean(vat && !['/', 'na', 'NA'].includes(vat));
}

/**
 * _ubl_add_party_legal_entity_nodes override
 * (account_edi_xml_pint_anz.py:65-89): for an AU or NZ commercial partner the
 * whole PartyLegalEntity list is replaced. A VAT becomes the Peppol company id
 * with the country scheme (ABN 0151 for AU, NZBN 0088 for NZ); without one the
 * preferred routing identifier is used. Returns undefined when Odoo leaves the
 * parent value untouched: another country, or no VAT and no identifier.
 */
export function pintAnzPartyLegalEntityNodes(
  input: PintAnzPartyLegalEntityInput,
): XmlNode[] | undefined {
  if (input.countryCode !== 'AU' && input.countryCode !== 'NZ') {
    return undefined;
  }
  const registrationName: XmlNode = {
    'cbc:RegistrationName': { _text: input.name ?? null },
  };
  if (partnerHasVat(input.vat)) {
    return [
      {
        ...registrationName,
        'cbc:CompanyID': {
          _text: input.vat ?? null,
          schemeID: input.countryCode === 'AU' ? '0151' : '0088',
        },
      },
    ];
  }
  const identifier = input.routingIdentifier;
  if (!identifier) {
    return undefined;
  }
  return [
    {
      ...registrationName,
      'cbc:CompanyID': { _text: identifier.value, schemeID: identifier.scheme },
    },
  ];
}
