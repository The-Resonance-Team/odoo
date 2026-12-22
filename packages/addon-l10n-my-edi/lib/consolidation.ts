// Pure consolidated-invoice decisions for the MyInvois export.
// Sources:
//   odoo-old/addons/l10n_my_edi/models/myinvois_document.py
//   odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
// Recordsets, search, create and the ORM domain engine stay in the caller.

/** `MAX_LINE_COUNT_PER_INVOICE` (myinvois_consolidate_invoice_wizard.py:7). */
export const MAX_LINE_COUNT_PER_INVOICE = 100;

/** The General Public TIN used by consolidated e-invoices (account_edi_xml_ubl_my.py:96-118). */
export const GENERAL_PUBLIC_TIN = 'EI00000000010';

/** `_is_refund_document` (myinvois_document.py:720-725): one single refund invoice. */
export function isRefundDocument(input: {
  readonly invoiceIds: readonly number[];
  readonly invoiceIsRefund: boolean;
}): boolean {
  return input.invoiceIds.length === 1 && input.invoiceIsRefund;
}

/**
 * `_is_consolidated_invoice` (myinvois_document.py:838-864): several linked
 * records, or a single one whose commercial partner is eligible for
 * consolidation (General Public or a partner without tax information). A
 * document created from the invoice itself keeps the invoice name and is never
 * consolidated.
 */
export function isConsolidatedInvoice(input: {
  readonly invoiceIds: readonly number[];
  readonly name?: string | null;
  readonly firstInvoiceName?: string | null;
  readonly commercialPartnerEligible: boolean;
}): boolean {
  if (input.invoiceIds.length > 1) {
    return true;
  }
  if (input.invoiceIds.length === 1) {
    if (input.name === input.firstInvoiceName) {
      return false;
    }
    return input.commercialPartnerEligible;
  }
  return false;
}

/** `_is_consolidated_invoice_refund` (myinvois_document.py:866-875): a refund of a document linked to several records. */
export function isConsolidatedInvoiceRefund(input: {
  readonly isRefundDocument: boolean;
  readonly refundedDocumentInvoiceIds: readonly number[];
}): boolean {
  return input.isRefundDocument && input.refundedDocumentInvoiceIds.length > 1;
}

/**
 * `_check_move_type` (myinvois_document.py:256-262): all invoices of one
 * document must share the same move type. Returns Odoo's message or null.
 */
export function moveTypeCheckError(input: {
  readonly invoiceMoveTypes: readonly string[];
  readonly documentMoveType?: string | null;
}): string | null {
  if (input.invoiceMoveTypes.length === 0 || !input.documentMoveType) {
    return null;
  }
  const distinct = new Set(input.invoiceMoveTypes);
  if (distinct.size === 1 && distinct.has(input.documentMoveType)) {
    return null;
  }
  return 'All invoices linked to a same MyInvois Document must have the same move_type.';
}

export interface InvoiceSequence {
  readonly id: number;
  readonly journalId: number;
  readonly sequencePrefix: string;
  readonly sequenceNumber: number;
}

/**
 * `_split_invoices_in_lines` (myinvois_document.py:895-921): groups invoices
 * per journal and sequence prefix, then splits each group whenever the
 * immediate predecessor is missing. The key is `journalId:sequencePrefix`;
 * each value lists the invoice-id groups (one XML line each), in sequence
 * order.
 */
export function splitInvoicesInLines(
  invoices: readonly InvoiceSequence[],
): Map<string, number[][]> {
  const grouped = new Map<string, InvoiceSequence[]>();
  for (const invoice of invoices) {
    const key = `${invoice.journalId}:${invoice.sequencePrefix}`;
    const group = grouped.get(key);
    if (group) {
      group.push(invoice);
    } else {
      grouped.set(key, [invoice]);
    }
  }

  const linesPerJournalPrefix = new Map<string, number[][]>();
  for (const [key, moves] of grouped) {
    const lines: number[][] = [];
    let current: number[] = [];
    const previousNumbers = new Set(moves.map((move) => move.sequenceNumber));
    for (const move of [...moves].sort((a, b) => a.sequenceNumber - b.sequenceNumber)) {
      if (move.sequenceNumber > 1 && !previousNumbers.has(move.sequenceNumber - 1)) {
        if (current.length > 0) {
          lines.push(current);
        }
        current = [move.id];
      } else {
        current.push(move.id);
      }
    }
    if (current.length > 0) {
      lines.push(current);
    }
    linesPerJournalPrefix.set(key, lines);
  }
  return linesPerJournalPrefix;
}

/** `_split_consolidated_invoice_record_in_lines` (myinvois_document.py:877-891): the first journal's lines. */
export function splitConsolidatedInvoiceRecordInLines(
  invoices: readonly InvoiceSequence[],
): number[][] {
  const lines = splitInvoicesInLines(invoices);
  const first = lines.values().next();
  return first.done ? [] : first.value;
}

/**
 * The line name of a consolidated base line (myinvois_document.py:807-810):
 * `first-last` over the sequence order, or the single name. An empty input
 * returns '' where Odoo would raise.
 */
export function consolidatedLineName(
  records: readonly { readonly sequenceNumber: number; readonly name: string }[],
): string {
  const sequenced = [...records].sort((a, b) => a.sequenceNumber - b.sequenceNumber);
  if (sequenced.length === 0) {
    return '';
  }
  return sequenced.length > 1
    ? `${sequenced[0].name}-${sequenced[sequenced.length - 1].name}`
    : sequenced[0].name;
}

/**
 * The temporary General Public partner of
 * `_add_myinvois_document_config_vals` (account_edi_xml_ubl_my.py:96-118),
 * used when the real partner is missing. The state is Johor (MY-01), and the
 * classification falls back to '00000 NOT APPLICABLE'.
 */
export function generalPublicPartnerValues(): {
  readonly name: string;
  readonly vat: string;
  readonly countryCode: string;
  readonly stateCode: string;
  readonly phone: string;
  readonly street: string;
  readonly city: string;
  readonly identificationType: string;
  readonly identificationNumber: string;
  readonly industrialClassification: { readonly code: string; readonly name: string };
} {
  return {
    name: 'General Public',
    vat: GENERAL_PUBLIC_TIN,
    countryCode: 'MY',
    stateCode: 'MY-01',
    phone: 'NA',
    street: 'NA',
    city: 'NA',
    identificationType: 'BRN',
    identificationNumber: 'NA',
    industrialClassification: { code: '00000', name: 'NOT APPLICABLE' },
  };
}
