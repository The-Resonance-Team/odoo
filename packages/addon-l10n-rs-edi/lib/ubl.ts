// Pure ports of the Serbian UBL 2.1 node contributions of Odoo 20.
// Source: odoo-old/addons/l10n_rs_edi/models/account_edi_xml_ubl_21_rs.py
//   _get_customization_id            :10-11
//   _add_invoice_header_nodes        :13-34
//   _add_document_line_amount_nodes  :62-68
//
// The base UBL nodes and the XML writer belong to account_edi_ubl_cii and stay
// with the caller; these functions return only the Serbian changes.

export type XmlNode = Record<string, unknown>;

/**
 * The eFaktura customization id (account_edi_xml_ubl_21_rs.py:10-11). The
 * Odoo method takes a process_type but ignores it.
 */
export const RS_CUSTOMIZATION_ID =
  'urn:cen.eu:en16931:2017#compliant#urn:mfin.gov.rs:srbdt:2022#conformant#urn:mfin.gov.rs:srbdtext:2022';

/** _get_customization_id (account_edi_xml_ubl_21_rs.py:10-11). */
export function getRsCustomizationId(): string {
  return RS_CUSTOMIZATION_ID;
}

export interface RsBillingReference {
  readonly 'cbc:ID': { readonly _text: string };
  readonly 'cbc:IssueDate': { readonly _text: string | null };
}

export interface RsInvoicePeriodEntry {
  readonly 'cbc:DescriptionCode': { readonly _text: string | null };
}

export interface RsInvoiceHeaderInput {
  readonly moveType: string;
  readonly reversedEntry?: {
    readonly name: string;
    readonly invoiceDate?: string | null;
  } | null;
  readonly taxDateObligationsCode?: string | null;
  /** document_node.get('cac:InvoicePeriod') before the Serbian override. */
  readonly existingInvoicePeriod?: unknown;
}

export interface RsInvoiceHeaderNodes {
  readonly 'cbc:CustomizationID': { readonly _text: string };
  readonly 'cac:BillingReference'?: RsBillingReference;
  readonly 'cac:InvoicePeriod': readonly [unknown, RsInvoicePeriodEntry];
}

/**
 * _add_invoice_header_nodes (account_edi_xml_ubl_21_rs.py:13-34): the
 * customization id is always overwritten. A credit note with a reversed entry
 * gets a BillingReference to it. InvoicePeriod becomes a list holding the
 * previous value (null when absent) followed by a DescriptionCode: '0' for a
 * credit note, else the tax-date-obligations code (null when unset, like
 * Odoo's False).
 */
export function rsInvoiceHeaderNodes(input: RsInvoiceHeaderInput): RsInvoiceHeaderNodes {
  const billingReference: RsBillingReference | null =
    input.moveType === 'out_refund' && input.reversedEntry
      ? {
          'cbc:ID': { _text: input.reversedEntry.name },
          'cbc:IssueDate': { _text: input.reversedEntry.invoiceDate ?? null },
        }
      : null;
  return {
    'cbc:CustomizationID': { _text: RS_CUSTOMIZATION_ID },
    ...(billingReference ? { 'cac:BillingReference': billingReference } : {}),
    'cac:InvoicePeriod': [
      input.existingInvoicePeriod ?? null,
      {
        'cbc:DescriptionCode': {
          _text: input.moveType === 'out_refund' ? '0' : (input.taxDateObligationsCode ?? null),
        },
      },
    ],
  };
}

/**
 * The SEF unit-code decision of _add_document_line_amount_nodes
 * (account_edi_xml_ubl_21_rs.py:62-68): H87 replaces C62, everything else is
 * kept.
 */
export function rsLineUnitCode(unitCode: string | null | undefined): string | null | undefined {
  return unitCode === 'C62' ? 'H87' : unitCode;
}

/**
 * _add_document_line_amount_nodes (account_edi_xml_ubl_21_rs.py:62-68): the
 * quantity node, named by the base builder's _get_tags_for_document_type
 * ('cbc:InvoicedQuantity' on invoices, 'cbc:CreditedQuantity' on credit
 * notes), switches from C62 to H87. Returns a copy; a missing quantity node is
 * an error as in Odoo, where the subscript would raise.
 */
export function applyRsLineUnitCode<T extends XmlNode>(lineNode: T, quantityTag: string): T {
  const quantityNode = lineNode[quantityTag];
  if (quantityNode === null || typeof quantityNode !== 'object' || Array.isArray(quantityNode)) {
    throw new Error(`missing UBL quantity node ${quantityTag}`);
  }
  const quantityRecord = quantityNode as XmlNode;
  const unitCode = rsLineUnitCode(quantityRecord.unitCode as string | null | undefined);
  if (unitCode === quantityRecord.unitCode) {
    return lineNode;
  }
  return { ...lineNode, [quantityTag]: { ...quantityRecord, unitCode } };
}
