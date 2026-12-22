import { describe, expect, test } from 'bun:test';

import { invoiceReportSelectList } from '@odoo/addon-l10n-latam-invoice-document';

describe('account.invoice.report._select_list', () => {
  test('appends the move document type to the selected columns', () => {
    // report/invoice_report.py:10-11
    expect(invoiceReportSelectList(['move_id.name', 'move_id.partner_id'])).toEqual([
      'move_id.name',
      'move_id.partner_id',
      'move_id.l10n_latam_document_type_id',
    ]);
    expect(invoiceReportSelectList([])).toEqual(['move_id.l10n_latam_document_type_id']);
  });

  test('does not mutate the given columns', () => {
    const columns = ['move_id.name'];
    invoiceReportSelectList(columns);
    expect(columns).toEqual(['move_id.name']);
  });
});
