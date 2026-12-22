import { describe, expect, test } from 'bun:test';

import {
  consolidationDefaultDates,
  consolidationWizardContext,
  journalDocumentsActionContext,
  statusUpdateActionContext,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/myinvois_document.py:455-490,
// 1260-1277 and account_journal_dashboard.py:10-24 (Odoo 20 @ 67611077d3ee).

describe('status update action context', () => {
  test('carries the document and the target status', () => {
    expect(statusUpdateActionContext({ documentId: 5, newStatus: 'cancelled' })).toEqual({
      default_document_id: 5,
      default_new_status: 'cancelled',
    });
  });
});

describe('consolidation wizard context', () => {
  test('carries the period and the consolidation type', () => {
    expect(consolidationWizardContext({ dateFrom: '2025-07-01', dateTo: '2025-07-31' })).toEqual({
      default_date_from: '2025-07-01',
      default_date_to: '2025-07-31',
      default_consolidation_type: 'pos',
    });
    expect(
      consolidationWizardContext({
        dateFrom: '2025-07-01',
        dateTo: '2025-07-31',
        consolidationType: 'invoice',
      }).default_consolidation_type,
    ).toBe('invoice');
  });

  test('the default period is last month, or the day after the latest document', () => {
    expect(consolidationDefaultDates({ today: new Date('2025-07-15T10:00:00Z') })).toEqual({
      dateFrom: '2025-06-01',
      dateTo: '2025-06-30',
    });
    // January wraps to December of the previous year.
    expect(consolidationDefaultDates({ today: new Date('2025-01-10T10:00:00Z') })).toEqual({
      dateFrom: '2024-12-01',
      dateTo: '2024-12-31',
    });
    expect(
      consolidationDefaultDates({
        latestIssuanceDate: new Date('2025-02-27T00:00:00Z'),
        today: new Date('2025-03-05T00:00:00Z'),
      }),
    ).toEqual({ dateFrom: '2025-02-28', dateTo: '2025-02-28' });
  });
});

describe('journal documents action context', () => {
  test('pre-filters the document list on the journal', () => {
    expect(journalDocumentsActionContext(7)).toEqual({
      display_consolidate_invoice_button: true,
      journal_id: 7,
      search_default_journal_id: 7,
    });
  });
});
