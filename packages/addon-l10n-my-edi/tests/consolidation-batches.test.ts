import { describe, expect, test } from 'bun:test';

import {
  consolidatedDocumentBatches,
  type ConsolidationBatchInvoice,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/wizard/myinvois_consolidate_invoice_wizard.py:112-131
// (Odoo 20 @ 67611077d3ee). Odoo groups recordsets; the rewrite groups plain
// snapshots with the same order.

const batchInvoice = (
  id: number,
  overrides: Partial<ConsolidationBatchInvoice> = {},
): ConsolidationBatchInvoice => ({
  id,
  journalId: 1,
  sequencePrefix: 'INV/2025/',
  sequenceNumber: id,
  currencyId: 1,
  companyId: 1,
  moveType: 'out_invoice',
  ...overrides,
});

describe('consolidated document batches', () => {
  test('one batch per currency and journal/prefix', () => {
    const batches = consolidatedDocumentBatches(
      [
        batchInvoice(1),
        batchInvoice(2),
        batchInvoice(3, { currencyId: 2 }),
        batchInvoice(4, { journalId: 2 }),
      ],
      false,
    );
    expect(batches.map((batch) => [batch.currencyId, batch.journalId, batch.invoiceIds])).toEqual([
      [1, 1, [1, 2]],
      [1, 2, [4]],
      [2, 1, [3]],
    ]);
  });

  test('the document carries the first invoice type, company and debit flag', () => {
    const [batch] = consolidatedDocumentBatches(
      [
        batchInvoice(1, { moveType: 'out_refund', debitOriginId: 9 }),
        batchInvoice(2, { moveType: 'out_refund', debitOriginId: 9 }),
      ],
      true,
    );
    expect(batch).toEqual({
      invoiceIds: [1, 2],
      companyId: 1,
      currencyId: 1,
      isConsolidatedInvoice: true,
      moveType: 'out_refund',
      journalId: 1,
      isDebitNote: true,
    });
    expect(
      consolidatedDocumentBatches([batchInvoice(1, { debitOriginId: 9 })], false)[0].isDebitNote,
    ).toBe(false);
  });

  test('every 100 lines starts a new document', () => {
    // Isolated invoices (even sequence numbers) make one line each.
    const invoices = Array.from({ length: 101 }, (_, index) =>
      batchInvoice(index + 1, { sequenceNumber: (index + 1) * 2 }),
    );
    const batches = consolidatedDocumentBatches(invoices, false);
    expect(batches).toHaveLength(2);
    expect(batches[0].invoiceIds).toHaveLength(100);
    expect(batches[1].invoiceIds).toEqual([101]);
  });

  test('continuous invoices count as one line', () => {
    const invoices = Array.from({ length: 150 }, (_, index) => batchInvoice(index + 1));
    const batches = consolidatedDocumentBatches(invoices, false);
    expect(batches).toHaveLength(1);
    expect(batches[0].invoiceIds).toHaveLength(150);
  });
});
