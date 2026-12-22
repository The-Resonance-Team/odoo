// Pure UBL party-node values of Odoo 20's CIUS-RO export.
// Source: odoo-old/addons/l10n_ro_edi/models/account_edi_xml_ubl_ciusro.py
//   _ubl_get_partner_address_node                       :52-65
//   _ubl_add_accounting_supplier_party_tax_scheme_nodes  :67-85
//   _ubl_add_accounting_supplier_party_legal_entity_nodes :87-114
//   _ubl_add_accounting_customer_party_tax_scheme_nodes  :116-133
//   _ubl_add_accounting_customer_party_legal_entity_nodes :135-158
//
// The base address node is the already-ported UBL mapping
// (account_edi_xml_ubl_20._get_address_node). Nodes use Odoo's tag keys and
// {_text, ...attrs} leaves, so the caller serializes them with its own writer.

import {
  getPartnerAddressNode,
  type AddressRef,
  type XmlNode,
} from '@odoo/addon-account-edi-ubl-cii';

import { DEFAULT_VAT } from './constants';
import {
  additionalIdentifier,
  formatSectorRo,
  getCustomerVat,
  hasVat,
  taxSchemeId,
  type CiusroPartnerRef,
} from './vat';

export interface CiusroAddressRef extends AddressRef {
  readonly stateCode?: string | null;
}

/**
 * _ubl_get_partner_address_node override (account_edi_xml_ubl_ciusro.py:52-65):
 * with a state, CountrySubentity is "<country>-<state code>" and a Bucharest
 * ("B") address gets its city normalized to the SECTORX form.
 */
export function getCiusroPartnerAddressNode(address: CiusroAddressRef): XmlNode {
  const node = getPartnerAddressNode(address);
  if (!address.stateCode) {
    return node;
  }
  node['cbc:CountrySubentity'] = {
    _text: `${address.countryCode ?? 'False'}-${address.stateCode}`,
  };
  if (address.stateCode === 'B' && address.city) {
    node['cbc:CityName'] = { _text: formatSectorRo(address.city) };
  }
  return node;
}

function legalEntityNode(name: string | null | undefined, companyId: string): XmlNode {
  return {
    'cbc:RegistrationName': { _text: name ?? null },
    'cbc:CompanyID': { _text: companyId, schemeID: null },
  };
}

function partyTaxSchemeNode(companyId: string): XmlNode {
  return {
    'cbc:CompanyID': { _text: companyId },
    'cac:TaxScheme': { 'cbc:ID': { _text: taxSchemeId(companyId) } },
  };
}

/**
 * _ubl_add_accounting_supplier_party_tax_scheme_nodes
 * (account_edi_xml_ubl_ciusro.py:67-85): the supplier id is its VAT or RO_VAT,
 * else RO_EN; no id yields no node.
 */
export function getSupplierPartyTaxSchemeNodes(partner: CiusroPartnerRef): XmlNode[] {
  const roVat = partner.vat || additionalIdentifier(partner, 'RO_VAT');
  const companyId = hasVat(roVat) ? roVat : additionalIdentifier(partner, 'RO_EN');
  return companyId ? [partyTaxSchemeNode(companyId)] : [];
}

/**
 * _ubl_add_accounting_supplier_party_legal_entity_nodes
 * (account_edi_xml_ubl_ciusro.py:87-114): the legal registration id is the
 * RO-prefixed VAT when there is one, else RO_EN, else absent.
 */
export function getSupplierPartyLegalEntityNodes(partner: CiusroPartnerRef): XmlNode[] {
  const roVat = partner.vat || additionalIdentifier(partner, 'RO_VAT');
  if (hasVat(roVat)) {
    return [legalEntityNode(partner.name, roVat)];
  }
  const value = additionalIdentifier(partner, 'RO_EN');
  return value ? [legalEntityNode(partner.name, value)] : [];
}

/**
 * _ubl_add_accounting_customer_party_tax_scheme_nodes
 * (account_edi_xml_ubl_ciusro.py:116-133): the customer identifier is its
 * country-prefixed VAT, or the placeholder DEFAULT_VAT.
 */
export function getCustomerPartyTaxSchemeNodes(partner: CiusroPartnerRef): XmlNode[] {
  const roVat = getCustomerVat(partner);
  const companyId = hasVat(roVat) ? roVat : DEFAULT_VAT;
  return [partyTaxSchemeNode(companyId)];
}

/**
 * _ubl_add_accounting_customer_party_legal_entity_nodes
 * (account_edi_xml_ubl_ciusro.py:135-158): same identifier choice as the tax
 * scheme, and the placeholder is always present for a customer.
 */
export function getCustomerPartyLegalEntityNodes(partner: CiusroPartnerRef): XmlNode[] {
  const roVat = getCustomerVat(partner);
  const companyId = hasVat(roVat) ? roVat : DEFAULT_VAT;
  return [legalEntityNode(partner.name, companyId)];
}
