// Pure document-type decisions for the MyInvois export.
// Source: odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
// Recordsets, refund reconciliation and mapping are reduced to plain inputs.

import type { DocumentTypeCode, MoveType, MyInvoisDocumentRef } from './types';

const SELF_BILLED_CODES = new Set<DocumentTypeCode>(['11', '12', '13', '14']);
const ADJUSTMENT_CODES = new Set<DocumentTypeCode>(['02', '03', '04', '12', '13', '14']);
const SELF_BILLED_ADJUSTMENT_CODES = new Set<DocumentTypeCode>(['12', '13', '14']);

/** Whether the supplier and customer must be swapped (account_edi_xml_ubl_my.py:86-155, 410-418). */
export function isSelfBilledCode(code: string): boolean {
  return SELF_BILLED_CODES.has(code as DocumentTypeCode);
}

/** Credit, debit and refund notes, normal or self-billed. */
export function isAdjustmentCode(code: string): boolean {
  return ADJUSTMENT_CODES.has(code as DocumentTypeCode);
}

/** `_myinvois_is_debit_notes_used` (myinvois_document.py:1464-1465): the feature exists when account_debit_note is installed. */
export function isDebitNotesUsed(hasDebitOriginField: boolean): boolean {
  return hasDebitOriginField;
}

export interface DocumentTypeInvoice {
  readonly moveType: MoveType;
  /** `invoice.is_refund()`. */
  readonly isRefund: boolean;
  /** `invoice.payment_state`. */
  readonly paymentState: string;
  /** Move types of the lines reconciled with the payment-term lines. */
  readonly counterpartMoveTypes: readonly string[];
  /** `invoice.debit_origin_id._get_active_myinvois_document()` per invoice. */
  readonly debitOrigins?: readonly MyInvoisDocumentRef[];
  /** `invoice.reversed_entry_id._get_active_myinvois_document()` per invoice. */
  readonly refundedDocuments?: readonly MyInvoisDocumentRef[];
}

/** Odoo's recordset union deduplicates by id; plain refs fall back to the name. */
function unionDocuments(documents: readonly MyInvoisDocumentRef[]): MyInvoisDocumentRef[] {
  const seen = new Set<string>();
  const union: MyInvoisDocumentRef[] = [];
  for (const document of documents) {
    const key = document.id !== undefined ? `id:${document.id}` : `name:${document.name ?? ''}`;
    if (!seen.has(key)) {
      seen.add(key);
      union.push(document);
    }
  }
  return union;
}

export interface DocumentTypeDecision {
  readonly code: DocumentTypeCode;
  readonly originalDocuments: readonly MyInvoisDocumentRef[];
}

/**
 * `_l10n_my_edi_get_document_type_code` (account_edi_xml_ubl_my.py:757-780):
 * '01' invoice / '11' self-billed bill by default, '03'/'13' for debit notes,
 * '02'/'12' for credit notes and '04'/'14' for refunds (a paid credit note),
 * with the original document(s) needed by adjustments. Consolidated
 * documents without invoices keep '01'.
 */
export function getDocumentTypeCode(input: {
  readonly isConsolidatedInvoice: boolean;
  readonly invoices: readonly DocumentTypeInvoice[];
  readonly debitNotesUsed: boolean;
}): DocumentTypeDecision {
  let code: DocumentTypeCode = '01';
  let originalDocuments: readonly MyInvoisDocumentRef[] = [];
  const { invoices } = input;

  if (!input.isConsolidatedInvoice || invoices.length > 0) {
    const first = invoices[0];
    if (input.debitNotesUsed && first.debitOrigins?.length) {
      code = first.moveType === 'out_invoice' ? '03' : '13';
      originalDocuments = unionDocuments(invoices.flatMap((invoice) => invoice.debitOrigins ?? []));
    } else if (first.isRefund) {
      const details = getRefundDetails({
        moveType: first.moveType,
        paymentStates: invoices.map((invoice) => invoice.paymentState),
        counterpartMoveTypes: invoices.flatMap((invoice) => invoice.counterpartMoveTypes),
        refundedDocuments: invoices.flatMap((invoice) => invoice.refundedDocuments ?? []),
      });
      if (first.moveType === 'out_refund') {
        code = details.isRefund ? '04' : '02';
      } else {
        code = details.isRefund ? '14' : '12';
      }
      originalDocuments = details.refundedDocuments;
    } else {
      code = first.moveType === 'out_invoice' ? '01' : '11';
    }
  }
  return { code, originalDocuments };
}

export interface RefundDetails {
  readonly isRefund: boolean;
  readonly refundedDocuments: readonly MyInvoisDocumentRef[];
}

/**
 * `_l10n_my_edi_get_refund_details` (account_edi_xml_ubl_my.py:783-800): a
 * credit note is a refund when it is fully paid and reconciled against a
 * payment or bank transaction (not against the original invoice). The refunded
 * document is the active document of the reversed entry.
 */
export function getRefundDetails(input: {
  readonly moveType: MoveType;
  readonly paymentStates: readonly string[];
  readonly counterpartMoveTypes: readonly string[];
  readonly refundedDocuments?: readonly MyInvoisDocumentRef[];
}): RefundDetails {
  const counterpartMoveType = input.moveType === 'out_refund' ? 'out_invoice' : 'in_invoice';
  const hasPayments = input.counterpartMoveTypes.some(
    (moveType) => moveType !== counterpartMoveType,
  );
  const isPaid = input.paymentStates.every((state) =>
    ['in_payment', 'paid', 'reversed'].includes(state),
  );
  return {
    isRefund: isPaid && hasPayments,
    refundedDocuments: unionDocuments(input.refundedDocuments ?? []),
  };
}

export interface OriginalDocumentInput {
  readonly documentTypeCode: DocumentTypeCode;
  readonly originalDocument?: MyInvoisDocumentRef | null;
}

/**
 * `_get_original_document_id` (account_edi_xml_ubl_my.py:351-368): the id of
 * the adjusted document, read from the sent XML when it exists (the bill
 * reference may have changed since), then the invoice reference for self-billed
 * adjustments, then the document name.
 */
export function getOriginalDocumentId(input: OriginalDocumentInput): string | null {
  const original = input.originalDocument;
  if (!isAdjustmentCode(input.documentTypeCode) || !original) {
    return null;
  }
  if (original.hasFile) {
    return original.decodedOriginalDocumentId ?? null;
  }
  if (SELF_BILLED_ADJUSTMENT_CODES.has(input.documentTypeCode) && original.firstInvoiceRef) {
    return original.firstInvoiceRef;
  }
  return original.name || null;
}

export interface BillingReference {
  readonly id: string;
  readonly uuid: string;
}

/**
 * `cac:BillingReference` (account_edi_xml_ubl_my.py:390-397): one reference per
 * original document, or a single placeholder when the adjustment has none.
 * Both fields fall back to 'NA'.
 */
export function billingReferences(input: {
  readonly documentTypeCode: DocumentTypeCode;
  readonly originalDocuments: readonly MyInvoisDocumentRef[];
}): BillingReference[] | null {
  if (!isAdjustmentCode(input.documentTypeCode)) {
    return null;
  }
  const documents = input.originalDocuments.length > 0 ? input.originalDocuments : [null];
  return documents.map((original) => ({
    id:
      getOriginalDocumentId({
        documentTypeCode: input.documentTypeCode,
        originalDocument: original,
      }) || 'NA',
    uuid: original?.externalUuid || 'NA',
  }));
}

/**
 * `document_ref` in `_add_myinvois_document_config_vals`
 * (account_edi_xml_ubl_my.py:130-135): self-billed documents carry the joined
 * bill references of their invoices.
 */
export function selfBilledDocumentRef(input: {
  readonly documentTypeCode: DocumentTypeCode;
  readonly invoiceRefs: readonly (string | null | undefined)[];
}): string | null {
  if (!isSelfBilledCode(input.documentTypeCode)) {
    return null;
  }
  const refs = input.invoiceRefs.filter((ref): ref is string => Boolean(ref));
  return refs.length > 0 ? refs.join(',') : null;
}

/**
 * `cbc:ID` override (account_edi_xml_ubl_my.py:406-408): self-billed documents
 * use the number given by the supplier, except for consolidated ones.
 */
export function usesSupplierDocumentRef(input: {
  readonly documentTypeCode: DocumentTypeCode;
  readonly documentRef?: string | null;
  readonly isConsolidated: boolean;
}): boolean {
  return (
    isSelfBilledCode(input.documentTypeCode) && Boolean(input.documentRef) && !input.isConsolidated
  );
}
