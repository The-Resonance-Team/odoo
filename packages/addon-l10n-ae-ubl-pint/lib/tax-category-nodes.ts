// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
//   _ubl_get_tax_category_node                     :238-247
//   _ubl_get_line_item_node_classified_tax_category_node :249-263
//
// Odoo mutates the node in place; these return copies.

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import { aeSetNodeText } from './document-nodes';

/**
 * _ubl_get_tax_category_node override (account_edi_xml_pint_ae.py:238-247):
 * no VAT rate on category E (ibr-121-ae, aligned-ibrp-e-05).
 */
export function getAeTaxCategoryNode(node: XmlNode, taxCategoryCode?: string | null): XmlNode {
  if (taxCategoryCode !== 'E') {
    return { ...node };
  }
  return aeSetNodeText(node, 'cbc:Percent', null);
}

export interface AeClassifiedTaxCategory {
  readonly code?: string | null;
  readonly exemptionReasonCode?: string | null;
  readonly exemptionReason?: string | null;
}

/**
 * _ubl_get_line_item_node_classified_tax_category_node override
 * (account_edi_xml_pint_ae.py:249-263): the exemption reason code and text
 * are added when set, and the VAT rate is dropped on category E
 * (aligned-ibrp-e-05).
 */
export function getAeClassifiedTaxCategoryNode(
  node: XmlNode,
  taxCategory: AeClassifiedTaxCategory,
): XmlNode {
  let result = { ...node };
  if (taxCategory.exemptionReasonCode) {
    result = aeSetNodeText(result, 'cbc:TaxExemptionReasonCode', taxCategory.exemptionReasonCode);
    result = aeSetNodeText(result, 'cbc:TaxExemptionReason', taxCategory.exemptionReason ?? null);
  }
  if (taxCategory.code === 'E') {
    result = aeSetNodeText(result, 'cbc:Percent', null);
  }
  return result;
}
