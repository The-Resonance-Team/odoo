// Source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py
//   _ubl_add_party_tax_scheme_nodes                       :68-80
//   _ubl_add_accounting_supplier_party_tax_scheme_nodes   :82-95
//
// The partner record is plain values and the parent nodes are the caller's.

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';

export interface PintMyTaxSchemePartner {
  /** `commercial_partner.country_code`. */
  readonly countryCode?: string | null;
  /** `commercial_partner.sst_registration_number`. */
  readonly sstRegistrationNumber?: string | null;
  /** `commercial_partner.vat`. */
  readonly vat?: string | null;
}

/**
 * _ubl_add_party_tax_scheme_nodes override (account_edi_xml_pint_my.py:68-80):
 * for a Malaysian commercial partner the whole PartyTaxScheme list is
 * replaced by the SST registration (or 'NA') under the NOT_EU_VAT scheme.
 * Returns undefined when Odoo leaves the parent value untouched: another
 * country.
 */
export function pintMyPartyTaxSchemeNodes(partner: PintMyTaxSchemePartner): XmlNode[] | undefined {
  if (partner.countryCode !== 'MY') {
    return undefined;
  }
  return [
    {
      'cbc:CompanyID': { _text: partner.sstRegistrationNumber || 'NA' },
      'cac:TaxScheme': { 'cbc:ID': { _text: 'NOT_EU_VAT' } },
    },
  ];
}

/**
 * _ubl_add_accounting_supplier_party_tax_scheme_nodes override
 * (account_edi_xml_pint_my.py:82-95): after the party nodes, a Malaysian
 * supplier also gets its VAT (or 'NA') under the GST scheme. Returns the node
 * to append, or undefined when Odoo appends nothing (another country).
 */
export function pintMySupplierTaxSchemeNode(partner: PintMyTaxSchemePartner): XmlNode | undefined {
  if (partner.countryCode !== 'MY') {
    return undefined;
  }
  return {
    'cbc:CompanyID': { _text: partner.vat || 'NA' },
    'cac:TaxScheme': { 'cbc:ID': { _text: 'GST' } },
  };
}
