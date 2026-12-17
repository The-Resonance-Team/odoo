// Pure ports of the UBL/CII import document sign decisions of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/
//   account_edi_xml_cii_facturx._get_import_document_amount_sign :417-433
//   account_edi_ubl._get_import_document_amount_sign             :2185-2198
//
// The XML tree is reduced to the type code, the grand total and the root
// element name the decisions read.

export interface ImportAmountSign {
  readonly moveType: 'invoice' | 'refund';
  /** Multiplies every imported quantity; -1 for a negative invoice. */
  readonly qtyFactor: 1 | -1;
}

export interface CiiAmountSignInput {
  /** ExchangedDocument/TypeCode text. */
  readonly typeCode?: string | null;
  /** SpecifiedTradeSettlementHeaderMonetarySummation/GrandTotalAmount. */
  readonly grandTotalAmount?: number | null;
}

/**
 * _get_import_document_amount_sign (account_edi_xml_cii_facturx.py:417-433):
 * 381 and 261 are credit notes; 380, 389 and 527 are invoices, turned into a
 * refund with reversed quantities when their grand total is negative.
 */
export function getCiiImportDocumentAmountSign(input: CiiAmountSignInput): ImportAmountSign | null {
  if (input.typeCode === null || input.typeCode === undefined) {
    return null;
  }
  if (['381', '261'].includes(input.typeCode)) {
    return { moveType: 'refund', qtyFactor: 1 };
  }
  if (['380', '389', '527'].includes(input.typeCode)) {
    if (
      input.grandTotalAmount !== null &&
      input.grandTotalAmount !== undefined &&
      input.grandTotalAmount < 0
    ) {
      return { moveType: 'refund', qtyFactor: -1 };
    }
    return { moveType: 'invoice', qtyFactor: 1 };
  }
  return null;
}

export interface UblAmountSignInput {
  /** Local name of the root element: 'Invoice' or 'CreditNote'. */
  readonly rootName: string;
  /** LegalMonetaryTotal/TaxInclusiveAmount. */
  readonly taxInclusiveAmount?: number | null;
}

/**
 * _get_import_document_amount_sign (account_edi_ubl.py:2185-2198): a
 * CreditNote is a refund; an Invoice is an invoice, or a refund with
 * reversed quantities when its tax-inclusive amount is negative.
 */
export function getUblImportDocumentAmountSign(input: UblAmountSignInput): ImportAmountSign | null {
  if (input.rootName === 'Invoice') {
    if (
      input.taxInclusiveAmount !== null &&
      input.taxInclusiveAmount !== undefined &&
      input.taxInclusiveAmount < 0
    ) {
      return { moveType: 'refund', qtyFactor: -1 };
    }
    return { moveType: 'invoice', qtyFactor: 1 };
  }
  if (input.rootName === 'CreditNote') {
    return { moveType: 'refund', qtyFactor: 1 };
  }
  return null;
}
