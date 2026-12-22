// Port of the Chorus Pro party nodes of Odoo 20.
// Source: odoo-old/addons/l10n_fr_facturx_chorus_pro/models/account_edi_xml_ubl_bis3.py:44-94
//
// Odoo extends the UBL BIS3 party builders after super() wrote the base
// nodes. The port models only the extension: the caller passes the party node
// already built by the base builder. When the customer is behind Chorus Pro,
// the identification nodes are reset and rebuilt from the SIRET or the VAT,
// and the legal entity is replaced for a French partner with a SIRET.

import {
  isCustomerBehindChorusPro,
  type RoutingIdentifierRef,
  type XmlNode,
} from '@odoo/addon-account-edi-ubl-cii';

import { isFranceCountryCode } from './france';
import { type ChorusProPartnerRef, getAdditionalIdentifier } from './partner';

export interface ChorusProPartyInput {
  /** vals['customer'].commercial_partner_id (account_edi_xml_ubl_bis3.py:52,81). */
  readonly customer: RoutingIdentifierRef;
  /** vals['party_vals']['partner'].commercial_partner_id (lines 57-58,85-86). */
  readonly partner: ChorusProPartnerRef;
}

/**
 * _ubl_add_party_identification_nodes (account_edi_xml_ubl_bis3.py:44-72):
 * for a customer behind Chorus Pro, the PartyIdentification nodes written by
 * the base builder are discarded and one node is added: the SIRET under
 * scheme 0009 for a French partner that has one, otherwise the VAT with no
 * scheme. Odoo mutates the party node; the port returns a new node.
 */
export function addChorusProPartyIdentificationNodes(
  partyNode: XmlNode,
  input: ChorusProPartyInput,
): XmlNode {
  if (!isCustomerBehindChorusPro(input.customer)) {
    return partyNode;
  }
  const node: XmlNode = { ...partyNode };
  const nodes: XmlNode[] = [];
  node['cac:PartyIdentification'] = nodes;
  const siret = getAdditionalIdentifier(input.partner.additionalIdentifiers, 'FR_SIRET');
  if (isFranceCountryCode(input.partner.countryCode) && siret) {
    nodes.push({ 'cbc:ID': { _text: siret, schemeID: '0009' } });
  } else if (input.partner.vat) {
    nodes.push({ 'cbc:ID': { _text: input.partner.vat, schemeID: null } });
  }
  return node;
}

/**
 * _ubl_add_party_legal_entity_nodes (account_edi_xml_ubl_bis3.py:74-94): for
 * a customer behind Chorus Pro and a French partner with a SIRET, the
 * PartyLegalEntity nodes are replaced by one node carrying the registration
 * name and the SIRET under scheme 0009; otherwise the base nodes stay.
 * Odoo mutates the party node; the port returns a new node.
 */
export function addChorusProPartyLegalEntityNodes(
  partyNode: XmlNode,
  input: ChorusProPartyInput,
): XmlNode {
  if (!isCustomerBehindChorusPro(input.customer)) {
    return partyNode;
  }
  const siret = getAdditionalIdentifier(input.partner.additionalIdentifiers, 'FR_SIRET');
  if (!isFranceCountryCode(input.partner.countryCode) || !siret) {
    return partyNode;
  }
  return {
    ...partyNode,
    'cac:PartyLegalEntity': [
      {
        'cbc:RegistrationName': { _text: input.partner.name ?? null },
        'cbc:CompanyID': { _text: siret, schemeID: '0009' },
      },
    ],
  };
}
