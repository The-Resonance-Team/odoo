// Pure ports of the UBL/CII document-shape decisions of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/
//   account_edi_common._define_document_type   :204-208
//   account_edi_common._get_document_type      :210-211
//   account_edi_common._is_document            :213-214
//   account_edi_xml_ubl_20._get_document_template :53-58
//   account_edi_xml_ubl_20._get_document_nsmap :60-71
//   account_edi_xml_ubl_20._get_tags_for_document_type :76-102
//   account_edi_xml_ubl_20._is_document_allowance_charge :104-106
//   account_edi_xml_ubl_20._invoice_line_item_node_require_description :470-471
//   account_edi_xml_cii_facturx._get_document_nsmap :461-468
//   account_edi_ubl._get_document_nsmap         :2004-2016
//   account_edi_ubl._ubl_add_values_document_type :2037-2049
//   account_move._get_import_file_type         :214-242
//
// Odoo stores the document type with the record itself; here it is a plain
// name. The XML trees are reduced to the values the decisions read.

import type { MoveType } from '@odoo/addon-account';

import type { BaseLineRef } from './base-line-tax';

export type DocumentType =
  | 'invoice'
  | 'credit_note'
  | 'debit_note'
  | 'order'
  | 'self_invoice'
  | 'self_credit_note';

export interface DocumentTypeValues {
  readonly _documentType?: { readonly name: DocumentType };
}

/** _define_document_type (account_edi_common.py:204-208). */
export function defineDocumentType(
  values: DocumentTypeValues,
  documentType: DocumentType,
): DocumentTypeValues {
  return { ...values, _documentType: { name: documentType } };
}

/** _get_document_type (account_edi_common.py:210-211). */
export function getDocumentType(values: DocumentTypeValues): DocumentType | undefined {
  return values._documentType?.name;
}

/** _is_document (account_edi_common.py:213-214). */
export function isDocument(
  values: DocumentTypeValues,
  ...documentTypes: readonly DocumentType[]
): boolean {
  const documentType = getDocumentType(values);
  return documentType !== undefined && documentTypes.includes(documentType);
}

export type UblDocumentTemplate = 'Invoice' | 'CreditNote' | 'DebitNote';

/** _get_document_template (account_edi_xml_ubl_20.py:53-58): the QWeb template name. */
export function getDocumentTemplate(documentType: DocumentType): UblDocumentTemplate | undefined {
  return (
    {
      invoice: 'Invoice',
      credit_note: 'CreditNote',
      debit_note: 'DebitNote',
    } as const
  )[documentType as 'invoice' | 'credit_note' | 'debit_note'];
}

/** _get_document_nsmap (account_edi_xml_ubl_20.py:60-71). */
export function getUbl20DocumentNsmap(
  documentType: DocumentType,
): Record<string, string> | undefined {
  const rootNamespace = (
    {
      invoice: 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
      credit_note: 'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2',
      debit_note: 'urn:oasis:names:specification:ubl:schema:xsd:DebitNote-2',
      order: 'urn:oasis:names:specification:ubl:schema:xsd:Order-2',
    } as const
  )[documentType as 'invoice' | 'credit_note' | 'debit_note' | 'order'];
  if (!rootNamespace) {
    return undefined;
  }
  return {
    '': rootNamespace,
    cac: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
    cbc: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
    ext: 'urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2',
  };
}

/**
 * _get_document_nsmap (account_edi_ubl.py:2004-2016): the base UBL builder
 * maps the four invoice-side document types, including the self-billing ones.
 */
export function getUblDocumentNsmap(
  documentType: DocumentType,
): Record<string, string> | undefined {
  const rootNamespace = (
    {
      invoice: 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
      self_invoice: 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
      credit_note: 'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2',
      self_credit_note: 'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2',
    } as const
  )[documentType as 'invoice' | 'self_invoice' | 'credit_note' | 'self_credit_note'];
  if (!rootNamespace) {
    return undefined;
  }
  return {
    '': rootNamespace,
    cac: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
    cbc: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
    ext: 'urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2',
  };
}

/** _get_document_nsmap (account_edi_xml_cii_facturx.py:461-468). */
export function getCiiDocumentNsmap(): Record<string, string> {
  return {
    ram: 'urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100',
    rsm: 'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100',
    udt: 'urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100',
    qdt: 'urn:un:unece:uncefact:data:standard:QualifiedDataType:100',
    xsi: 'http://www.w3.org/2001/XMLSchema-instance',
  };
}

export interface DocumentTypeTags {
  readonly documentTypeCode: string | null;
  readonly monetaryTotal: string;
  readonly documentLine: string;
  readonly lineQuantity: string;
}

/** _get_tags_for_document_type (account_edi_xml_ubl_20.py:76-102). */
export function getTagsForDocumentType(documentType: DocumentType): DocumentTypeTags | undefined {
  const documentTypeCode = (
    {
      invoice: 'cbc:InvoiceTypeCode',
      credit_note: 'cbc:CreditNoteTypeCode',
      debit_note: null,
      order: 'cbc:OrderTypeCode',
    } as const
  )[documentType as 'invoice' | 'credit_note' | 'debit_note' | 'order'];
  const monetaryTotal = (
    {
      invoice: 'cac:LegalMonetaryTotal',
      credit_note: 'cac:LegalMonetaryTotal',
      debit_note: 'cac:RequestedMonetaryTotal',
      order: 'cac:AnticipatedMonetaryTotal',
    } as const
  )[documentType as 'invoice' | 'credit_note' | 'debit_note' | 'order'];
  const documentLine = (
    {
      invoice: 'cac:InvoiceLine',
      credit_note: 'cac:CreditNoteLine',
      debit_note: 'cac:DebitNoteLine',
      order: 'cac:OrderLine',
    } as const
  )[documentType as 'invoice' | 'credit_note' | 'debit_note' | 'order'];
  const lineQuantity = (
    {
      invoice: 'cbc:InvoicedQuantity',
      credit_note: 'cbc:CreditedQuantity',
      debit_note: 'cbc:DebitedQuantity',
      order: 'cbc:Quantity',
    } as const
  )[documentType as 'invoice' | 'credit_note' | 'debit_note' | 'order'];
  if (monetaryTotal === undefined || documentLine === undefined || lineQuantity === undefined) {
    return undefined;
  }
  return { documentTypeCode, monetaryTotal, documentLine, lineQuantity };
}

/** _is_document_allowance_charge (account_edi_xml_ubl_20.py:104-106). */
export function isDocumentAllowanceCharge(baseLine: BaseLineRef): boolean {
  return baseLine.specialType === 'early_payment';
}

/**
 * _invoice_line_item_node_require_description
 * (account_edi_xml_ubl_20.py:470-471): the base UBL builder never requires a
 * description; no module at the pin overrides it.
 */
export function invoiceLineItemNodeRequireDescription(): boolean {
  return false;
}

/**
 * _ubl_add_values_document_type (account_edi_ubl.py:2037-2049): the invoice
 * side document type of a move: customer invoices and refunds map to invoice
 * and credit note, vendor bills and refunds to the self-billing types.
 */
export function getDocumentTypeFromMoveType(
  moveType: MoveType,
): 'invoice' | 'credit_note' | 'self_invoice' | 'self_credit_note' | undefined {
  return (
    {
      out_invoice: 'invoice',
      out_refund: 'credit_note',
      in_invoice: 'self_invoice',
      in_refund: 'self_credit_note',
    } as const
  )[moveType as 'out_invoice' | 'out_refund' | 'in_invoice' | 'in_refund'];
}
