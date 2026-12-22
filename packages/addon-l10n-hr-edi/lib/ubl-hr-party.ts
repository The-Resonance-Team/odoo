// Pure ports of the CIUS HR party identifiers of Odoo 20.
// Source: odoo-old/addons/l10n_hr_edi/models/account_edi_xml_ubl_hr.py
//   _ubl_add_party_endpoint_id_node      :271-286
//   _ubl_add_party_identification_nodes  :288-308
//   _add_invoice_accounting_supplier_party_nodes :310-324
//
// The values are resolved from the commercial partner: the personal OIB, the
// HR_EN additional identifier or the VAT number. Odoo returns a recordset;
// here the caller supplies plain values.

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';

/** The res.partner fields the CIUS HR party nodes read. */
export interface HrCommercialPartnerRef {
  readonly personalOib?: string | null;
  readonly businessUnitCode?: string | null;
  readonly vat?: string | null;
  /** commercial_partner._get_additional_identifier('HR_EN') resolved by the caller. */
  readonly hrEn?: string | null;
}

export interface HrPartyRef {
  readonly commercialPartner: HrCommercialPartnerRef;
}

/**
 * Python str.strip('HR'): remove every leading and trailing H or R
 * character, not the 'HR' prefix as a whole.
 */
export function stripHrVatChars(vat: string): string {
  return vat.replace(/^[HR]+/, '').replace(/[HR]+$/, '');
}

export interface HrEndpointId {
  readonly text: string | null;
  readonly schemeId: '9934' | '0088';
}

/**
 * _ubl_add_party_endpoint_id_node (account_edi_xml_ubl_hr.py:271-286): the
 * personal OIB (scheme 9934) wins, then HR_EN (0088), then the VAT without
 * its HR characters (9934).
 */
export function hrPartyEndpointId(party: HrPartyRef): HrEndpointId {
  const partner = party.commercialPartner;
  if (partner.personalOib) {
    return { text: partner.personalOib, schemeId: '9934' };
  }
  if (partner.hrEn) {
    return { text: partner.hrEn, schemeId: '0088' };
  }
  return { text: stripHrVatChars(partner.vat ?? ''), schemeId: '9934' };
}

/**
 * _ubl_add_party_identification_nodes (account_edi_xml_ubl_hr.py:288-308): a
 * single cac:PartyIdentification/cbc:ID whose text embeds the scheme, the
 * identifier and, for the OIB and VAT branches, the business unit code as
 * ::HR99:<code>. The HR_EN branch never appends the business unit code.
 */
export function hrPartyIdentification(party: HrPartyRef): XmlNode[] {
  const partner = party.commercialPartner;
  const buCode = partner.businessUnitCode ? `::HR99:${partner.businessUnitCode}` : '';
  let ident: string;
  if (partner.personalOib) {
    ident = `9934:${partner.personalOib}${buCode}`;
  } else if (partner.hrEn) {
    ident = `0088:${partner.hrEn}`;
  } else {
    ident = `9934:${stripHrVatChars(partner.vat ?? '')}${buCode}`;
  }
  return [{ 'cbc:ID': { _text: ident, schemeID: null } }];
}

export interface HrSellerContactInput {
  /** account.move.l10n_hr_operator_oib. */
  readonly operatorOib?: string | null;
  /** account.move.l10n_hr_operator_name. */
  readonly operatorName?: string | null;
}

/**
 * _add_invoice_accounting_supplier_party_nodes
 * (account_edi_xml_ubl_hr.py:310-324): the cac:SellerContact node carrying
 * the operator OIB and label.
 */
export function hrSellerContact(input: HrSellerContactInput): XmlNode {
  return {
    'cac:SellerContact': {
      'cbc:ID': { _text: input.operatorOib ?? null },
      'cbc:Name': { _text: input.operatorName ?? null },
    },
  };
}
