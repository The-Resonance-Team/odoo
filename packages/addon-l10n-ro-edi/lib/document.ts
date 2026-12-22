// Pure UBL document values of Odoo 20's CIUS-RO export.
// Source: odoo-old/addons/l10n_ro_edi/models/account_edi_xml_ubl_ciusro.py
//   _export_invoice_filename                  :31-32
//   _get_document_type_code_node              :34-41
//   _ubl_add_customization_id_node            :47-50
//   _add_invoice_line_item_nodes              :160-169
//   _ubl_add_line_item_name_description_nodes :171-179
//   _ubl_add_notes_nodes                      :181-191
//   _import_retrieve_partner_vals             :237-245
//
// Node objects use Odoo's tag keys and {_text, ...attrs} leaves; the XML
// writer itself is not ported.

import {
  classifyUblCiiImportFileType,
  type ImportFileDescriptor,
  type NodeValue,
  type UblCiiImportFileType,
  type XmlNode,
} from '@odoo/addon-account-edi-ubl-cii';

import { CIUS_RO_CUSTOMIZATION_ID } from './constants';

/** NodeValue with a writable _text, for the Odoo node mutations below. */
interface MutableNodeValue extends NodeValue {
  _text?: string | number | boolean | null;
}

/** _export_invoice_filename (account_edi_xml_ubl_ciusro.py:31-32). */
export function exportInvoiceFilename(invoiceName: string): string {
  return `${invoiceName.replaceAll('/', '_')}_cius_ro.xml`;
}

/**
 * _get_document_type_code_node (account_edi_xml_ubl_ciusro.py:34-41): only a
 * credit note gets a DocumentTypeCode, with the value '50'.
 */
export function getDocumentTypeCodeNode(moveType: string): NodeValue | undefined {
  return moveType === 'out_refund' ? { _text: '50' } : undefined;
}

/**
 * _ubl_add_customization_id_node (account_edi_xml_ubl_ciusro.py:47-50): the
 * CIUS-RO customization id replaces the Peppol one on the document node.
 */
export function setCustomizationId(documentNode: XmlNode): XmlNode {
  const node = documentNode['cbc:CustomizationID'] as MutableNodeValue | undefined;
  if (node) {
    node._text = CIUS_RO_CUSTOMIZATION_ID;
  } else {
    documentNode['cbc:CustomizationID'] = { _text: CIUS_RO_CUSTOMIZATION_ID };
  }
  return documentNode;
}

/**
 * _add_invoice_line_item_nodes (account_edi_xml_ubl_ciusro.py:160-169): the
 * product CPV code becomes the item classification code with listID STI.
 */
export function setLineItemCommodityClassification(itemNode: XmlNode, cpvCode: string): XmlNode {
  itemNode['cac:CommodityClassification'] = {
    'cbc:ItemClassificationCode': { _text: cpvCode, listID: 'STI' },
  };
  return itemNode;
}

/** Python slicing counts code points, not UTF-16 units. */
function truncateCodePoints(value: string, length: number): string {
  const chars = [...value];
  return chars.length > length ? chars.slice(0, length).join('') : value;
}

/**
 * _ubl_add_line_item_name_description_nodes (account_edi_xml_ubl_ciusro.py:171-179):
 * the SPV caps the item name at 100 and the description at 200 characters.
 */
export function truncateItemNameDescription(itemNode: XmlNode): XmlNode {
  const name = itemNode['cbc:Name'] as MutableNodeValue | undefined;
  if (name?._text) {
    name._text = truncateCodePoints(String(name._text), 100);
  }
  const description = itemNode['cbc:Description'] as MutableNodeValue | undefined;
  if (description?._text) {
    description._text = truncateCodePoints(String(description._text), 200);
  }
  return itemNode;
}

/**
 * _ubl_add_notes_nodes (account_edi_xml_ubl_ciusro.py:181-191): the SPV caps
 * the note at 300 characters.
 */
export function truncateNote(documentNode: XmlNode): XmlNode {
  const note = documentNode['cbc:Note'] as MutableNodeValue | undefined;
  if (note?._text) {
    note._text = truncateCodePoints(String(note._text), 300);
  }
  return documentNode;
}

/**
 * _get_import_file_type (account_move.py:70-83): a CIUS-RO customization id
 * identifies the Romanian UBL builder, anything else keeps the base UBL/CII
 * classification.
 */
export function getCiusroImportFileType(
  file: ImportFileDescriptor,
): 'account.edi.xml.ubl_ro' | UblCiiImportFileType {
  if (file.customizationId?.includes('CIUS-RO')) {
    return 'account.edi.xml.ubl_ro';
  }
  return classifyUblCiiImportFileType(file);
}

export interface ImportPartnerVals {
  routingIdentifier?: string | false | null;
  [key: string]: unknown;
}

/**
 * _import_retrieve_partner_vals (account_edi_xml_ubl_ciusro.py:237-245): ANAF
 * allows an email endpoint, but it must not become a partner routing id.
 */
export function cleanImportPartnerVals(vals: ImportPartnerVals): ImportPartnerVals {
  const endpoint = vals.routingIdentifier;
  if (endpoint && typeof endpoint === 'string' && endpoint.includes('@')) {
    return { ...vals, routingIdentifier: false };
  }
  return vals;
}
