// Pure document batching for the MyInvois consolidation wizard.
// Source: odoo-old/addons/l10n_my_edi/wizard/myinvois_consolidate_invoice_wizard.py
// The create call and the recordsets stay in the caller.

import {
  MAX_LINE_COUNT_PER_INVOICE,
  splitInvoicesInLines,
  type InvoiceSequence,
} from './consolidation';

export interface ConsolidationBatchInvoice extends InvoiceSequence {
  readonly currencyId: number;
  readonly companyId: number;
  readonly moveType: 'out_invoice' | 'out_refund' | 'in_invoice' | 'in_refund';
  readonly debitOriginId?: number | null;
}

export interface ConsolidationBatch {
  readonly invoiceIds: number[];
  readonly companyId: number;
  readonly currencyId: number;
  readonly isConsolidatedInvoice: true;
  readonly moveType: ConsolidationBatchInvoice['moveType'];
  readonly journalId: number;
  readonly isDebitNote: boolean;
}

/**
 * `_get_myinvois_consolidated_invoice_vals`
 * (myinvois_consolidate_invoice_wizard.py:112-131): groups by currency, splits
 * per journal/prefix into lines, and emits one document per
 * `MAX_LINE_COUNT_PER_INVOICE` lines. Input order drives output order.
 */
export function consolidatedDocumentBatches(
  invoices: readonly ConsolidationBatchInvoice[],
  usesDebitNote: boolean,
): ConsolidationBatch[] {
  const batches: ConsolidationBatch[] = [];
  const byCurrency = new Map<number, ConsolidationBatchInvoice[]>();
  for (const invoice of invoices) {
    const group = byCurrency.get(invoice.currencyId);
    if (group) {
      group.push(invoice);
    } else {
      byCurrency.set(invoice.currencyId, [invoice]);
    }
  }

  for (const [currencyId, currencyInvoices] of byCurrency) {
    for (const [journalPrefix, lines] of splitInvoicesInLines(currencyInvoices)) {
      const [journalId] = journalPrefix.split(':').map(Number);
      for (let index = 0; index < lines.length; index += MAX_LINE_COUNT_PER_INVOICE) {
        const batchLines = lines.slice(index, index + MAX_LINE_COUNT_PER_INVOICE);
        const invoiceIds = batchLines.flat();
        const first = currencyInvoices.find((invoice) => invoice.id === invoiceIds[0])!;
        batches.push({
          invoiceIds,
          companyId: first.companyId,
          currencyId,
          isConsolidatedInvoice: true,
          moveType: first.moveType,
          journalId,
          isDebitNote: usesDebitNote && Boolean(first.debitOriginId),
        });
      }
    }
  }
  return batches;
}
