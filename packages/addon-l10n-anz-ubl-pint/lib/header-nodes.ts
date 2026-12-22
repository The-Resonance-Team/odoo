// Source: odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py
//   _add_invoice_header_nodes          :58-63
//   _ubl_add_customization_id_node     :91-94
//
// Odoo mutates `vals['document_node']`; these return a copy, as the other
// addon packages do for in-place functions.

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import { PINT_ANZ_CUSTOMIZATION_ID, PINT_ANZ_PROFILE_ID } from './constants';

/**
 * _add_invoice_header_nodes (account_edi_xml_pint_anz.py:58-63): after the
 * BIS3 header is built, the A-NZ specialization always writes the Peppol
 * billing profile id, overriding the PINT self-billing value.
 */
export function pintAnzProfileIdNode(documentNode: XmlNode): XmlNode {
  return { ...documentNode, 'cbc:ProfileID': { _text: PINT_ANZ_PROFILE_ID } };
}

/**
 * _ubl_add_customization_id_node (account_edi_xml_pint_anz.py:91-94): after the
 * BIS3 node, the PINT A-NZ customization id replaces the BIS3 one.
 */
export function pintAnzCustomizationIdNode(documentNode: XmlNode): XmlNode {
  return { ...documentNode, 'cbc:CustomizationID': { _text: PINT_ANZ_CUSTOMIZATION_ID } };
}
