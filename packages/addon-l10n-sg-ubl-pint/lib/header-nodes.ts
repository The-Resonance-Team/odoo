// Source: odoo-old/addons/l10n_sg_ubl_pint/models/account_edi_xml_pint_sg.py
//   _add_invoice_header_nodes      :37-61
//   _ubl_add_customization_id_node :63-66
//
// Odoo mutates `vals['document_node']`; these return a copy.

import type { XmlNode, XmlNodeValue } from '@odoo/addon-account-edi-ubl-cii';

import { PINT_SG_CUSTOMIZATION_ID, PINT_SG_PROFILE_ID } from './constants';

/** The invoice values _add_invoice_header_nodes reads (account_edi_xml_pint_sg.py:40-50). */
export interface PintSgHeaderInvoice {
  /** `invoice._l10n_sg_get_uuid()` (account_move.py:9-15), see pintSgInvoiceUuid. */
  readonly uuid: string;
  /** `invoice.currency_id.name`. */
  readonly currencyName: string;
  /** `invoice.company_id.currency_id.name`. */
  readonly companyCurrencyName: string;
  /** `invoice.amount_untaxed_signed`, in company currency. */
  readonly amountUntaxedSigned: number;
  /** `invoice.amount_total_signed`, in company currency. */
  readonly amountTotalSigned: number;
}

/**
 * _add_invoice_header_nodes (account_edi_xml_pint_sg.py:37-61): after the BIS3
 * nodes, the Peppol billing profile id and the derived document UUID are
 * always written. When the invoice currency differs from the company
 * currency, [BR-53-GST-SG] also needs the totals in accounting currency as
 * `cac:AdditionalDocumentReference` entries (sgdtotal-excl-gst,
 * sgdtotal-incl-gst), replacing any existing list. Odoo compares the currency
 * records; the names are unique, so the names are compared here.
 */
export function pintSgAddInvoiceHeaderNodes(
  documentNode: XmlNode,
  invoice: PintSgHeaderInvoice,
): XmlNode {
  const node: XmlNode = {
    ...documentNode,
    'cbc:ProfileID': { _text: PINT_SG_PROFILE_ID },
    'cbc:UUID': { _text: invoice.uuid },
  };
  if (invoice.currencyName !== invoice.companyCurrencyName) {
    node['cac:AdditionalDocumentReference'] = [
      {
        'cbc:ID': { _text: invoice.companyCurrencyName },
        'cbc:DocumentTypeCode': { _text: 'sgdtotal-excl-gst' },
        'cbc:DocumentDescription': { _text: invoice.amountUntaxedSigned },
      },
      {
        'cbc:ID': { _text: invoice.companyCurrencyName },
        'cbc:DocumentTypeCode': { _text: 'sgdtotal-incl-gst' },
        'cbc:DocumentDescription': { _text: invoice.amountTotalSigned },
      },
    ];
  }
  return node;
}

/**
 * _ubl_add_customization_id_node (account_edi_xml_pint_sg.py:63-66): after the
 * BIS3/PINT-EU node, the PINT SG customization id replaces its text. Odoo
 * mutates only `_text`, so any other attribute of the node is kept.
 */
export function pintSgCustomizationIdNode(documentNode: XmlNode): XmlNode {
  const existing: XmlNodeValue = documentNode['cbc:CustomizationID'];
  const attributes =
    existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : {};
  return {
    ...documentNode,
    'cbc:CustomizationID': { ...attributes, _text: PINT_SG_CUSTOMIZATION_ID },
  };
}
