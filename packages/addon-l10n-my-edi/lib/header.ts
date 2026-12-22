// Pure header and party-selection decisions for the MyInvois export.
// Source: odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
// Recordsets, XML node assembly and the ORM stay in the caller.

import { isSelfBilledCode, usesSupplierDocumentRef } from './document-type';
import type { DocumentTypeCode } from './types';

export interface IssueTimestamp {
  readonly issueDate: string;
  readonly issueTime: string;
}

/**
 * `cbc:IssueDate` / `cbc:IssueTime` (account_edi_xml_ubl_my.py:370-376): the
 * current time in UTC, with the seconds and a literal 'Z'.
 */
export function issueTimestamp(now: Date): IssueTimestamp {
  const pad = (value: number) => String(value).padStart(2, '0');
  return {
    issueDate: `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}`,
    issueTime: `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}Z`,
  };
}

/** `cac:Delivery` (account_edi_xml_ubl_my.py:76-84, 420-423): only for non-consolidated invoices. */
export function deliveryPartyAdded(isConsolidated: boolean): boolean {
  return !isConsolidated;
}

export interface PartyRef {
  readonly id: number;
  readonly name: string;
  readonly displayName?: string;
}

export interface DocumentInvoiceParties {
  readonly customer: PartyRef;
  readonly partnerShipping?: PartyRef | null;
  readonly paymentTerm?: unknown;
}

export interface DocumentPartySelection {
  readonly supplier: PartyRef;
  readonly customer: PartyRef;
  readonly partnerShipping: PartyRef | null;
  readonly paymentTerm: unknown;
  readonly documentRef: string | null;
}

/**
 * `_add_myinvois_document_config_vals` (account_edi_xml_ubl_my.py:86-155):
 * consolidated documents bill the General Public with no shipping partner or
 * payment term; others use the first invoice's customer, shipping partner and
 * payment term. Self-billed documents then swap supplier and customer (the
 * shipping partner follows the new customer) and carry the joined bill
 * references.
 */
export function selectDocumentParties(input: {
  readonly isConsolidatedOrRefund: boolean;
  readonly documentTypeCode: DocumentTypeCode;
  readonly companyPartner: PartyRef;
  readonly generalPublicPartner: PartyRef;
  readonly invoice?: DocumentInvoiceParties | null;
  readonly invoiceRefs: readonly (string | null | undefined)[];
}): DocumentPartySelection {
  let supplier = input.companyPartner;
  let customer: PartyRef;
  let partnerShipping: PartyRef | null;
  let paymentTerm: unknown = null;

  if (input.isConsolidatedOrRefund) {
    customer = input.generalPublicPartner;
    partnerShipping = null;
  } else {
    const invoice = input.invoice;
    if (!invoice) {
      throw new Error('A non-consolidated document needs at least one invoice.');
    }
    customer = invoice.customer;
    partnerShipping = invoice.partnerShipping || customer;
    paymentTerm = invoice.paymentTerm ?? null;
  }

  let documentRef: string | null = null;
  if (isSelfBilledCode(input.documentTypeCode)) {
    [supplier, customer] = [customer, supplier];
    partnerShipping = customer;
    const refs = input.invoiceRefs.filter((ref) => Boolean(ref));
    documentRef = refs.length > 0 ? refs.join(',') : null;
  }

  return { supplier, customer, partnerShipping, paymentTerm, documentRef };
}

/**
 * `cbc:ID` (account_edi_xml_ubl_my.py:380, 406-408): the document name, except
 * for self-billed documents (not consolidated) that use the supplier's
 * reference.
 */
export function headerDocumentId(input: {
  readonly documentName: string;
  readonly documentTypeCode: DocumentTypeCode;
  readonly documentRef?: string | null;
  readonly isConsolidated: boolean;
}): string {
  return usesSupplierDocumentRef(input) ? input.documentRef! : input.documentName;
}

export interface AdditionalDocumentReference {
  readonly id: string;
  readonly documentType?: string;
}

/**
 * `cac:AdditionalDocumentReference` (account_edi_xml_ubl_my.py:398-405): the
 * customs form for self-billed documents ('CustomsImportForm'), the incoterm,
 * and the customs form for regular invoices ('K2'). Odoo emits placeholder
 * entries that the XML serializer drops; only present references are returned.
 */
export function additionalDocumentReferences(input: {
  readonly documentTypeCode: DocumentTypeCode;
  readonly customFormReference?: string | null;
  readonly incotermCode?: string | null;
}): AdditionalDocumentReference[] {
  const references: AdditionalDocumentReference[] = [];
  if (isSelfBilledCode(input.documentTypeCode) && input.customFormReference) {
    references.push({ id: input.customFormReference, documentType: 'CustomsImportForm' });
  }
  if (input.incotermCode) {
    references.push({ id: input.incotermCode });
  }
  if (['01', '02', '03', '04'].includes(input.documentTypeCode) && input.customFormReference) {
    references.push({ id: input.customFormReference, documentType: 'K2' });
  }
  return references;
}

/** `cac:PaymentTerms` (account_edi_xml_ubl_my.py:425-430): only when the document has a payment term. */
export function paymentTermsNote(paymentTerm: unknown): unknown {
  return paymentTerm ?? null;
}
