// Port of the Chorus Pro invoice header nodes of Odoo 20.
// Source: odoo-old/addons/l10n_fr_facturx_chorus_pro/models/account_edi_xml_ubl_bis3.py:25-42
//
// Odoo extends the UBL BIS3 header after super() wrote the base nodes. The
// port models only the extension: the caller passes the document node already
// built by the base builder.

import {
  isCustomerBehindChorusPro,
  type RoutingIdentifierRef,
  type XmlNode,
} from '@odoo/addon-account-edi-ubl-cii';

export interface ChorusProHeaderInput {
  /** vals['customer'].commercial_partner_id (account_edi_xml_ubl_bis3.py:28). */
  readonly customer: RoutingIdentifierRef;
  /** invoice.buyer_reference: Chorus Pro's 'Code de Service'. */
  readonly buyerReference?: string | null;
  /** invoice.purchase_order_reference: Chorus Pro's 'Engagement Juridique'. */
  readonly purchaseOrderReference?: string | null;
}

/**
 * _add_invoice_header_nodes (account_edi_xml_ubl_bis3.py:25-42): for a
 * customer behind Chorus Pro, the buyer reference becomes cbc:BuyerReference
 * and the purchase order reference replaces the whole cac:OrderReference
 * node written by the base builder. Falsy references are skipped. Odoo
 * mutates document_node; the port returns a new node and leaves the input
 * untouched.
 */
export function addChorusProInvoiceHeaderNodes(
  documentNode: XmlNode,
  input: ChorusProHeaderInput,
): XmlNode {
  if (!isCustomerBehindChorusPro(input.customer)) {
    return documentNode;
  }
  const node: XmlNode = { ...documentNode };
  if (input.buyerReference) {
    node['cbc:BuyerReference'] = { _text: input.buyerReference };
  }
  if (input.purchaseOrderReference) {
    node['cac:OrderReference'] = { 'cbc:ID': { _text: input.purchaseOrderReference } };
  }
  return node;
}
