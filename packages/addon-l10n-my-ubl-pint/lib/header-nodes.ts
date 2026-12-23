// Source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py
//   _ubl_add_customization_id_node :97-100
//   _ubl_add_profile_id_node       :102-105
//
// Odoo mutates `vals['document_node']`; these return a copy, as the other
// addon packages do for in-place functions.

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import { PINT_MY_CUSTOMIZATION_ID, PINT_MY_PROFILE_ID } from './constants';

/**
 * _ubl_add_customization_id_node (account_edi_xml_pint_my.py:97-100): after
 * the BIS3 node, the PINT MY customization id replaces the BIS3 one.
 */
export function pintMyCustomizationIdNode(documentNode: XmlNode): XmlNode {
  return { ...documentNode, 'cbc:CustomizationID': { _text: PINT_MY_CUSTOMIZATION_ID } };
}

/**
 * _ubl_add_profile_id_node (account_edi_xml_pint_my.py:102-105): after the
 * PINT node, the Peppol billing profile id is always written, overriding the
 * PINT self-billing value.
 */
export function pintMyProfileIdNode(documentNode: XmlNode): XmlNode {
  return { ...documentNode, 'cbc:ProfileID': { _text: PINT_MY_PROFILE_ID } };
}
