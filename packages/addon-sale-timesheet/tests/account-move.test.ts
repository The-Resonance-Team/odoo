import { describe, expect, test } from 'bun:test';

import {
  computeMoveTimesheetCounts,
  computeMoveTimesheetTotalDuration,
  filterDynamicAttachmentPlaceholders,
  getCreditNoteTimesheetsToClear,
  getInvoicedLinesDomain,
  getServicesAnalyticLineDomain,
  planInvoiceLineUnlinkTimesheets,
  planReversalTimesheetRelink,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/models/account_move.py
// _compute_timesheet_total_duration :17-32, _compute_timesheet_count :34-44,
// action_post :66-75, _domain_services_analytic_line :77-79,
// _analytic_line_domain_get_invoiced_lines :81-91; account_move_line.py
// unlink :8-38; account_move_reversal.py reverse_moves :8-25;
// account_move_send.py
// _get_placeholder_mail_template_dynamic_attachments_data :9-17.

const hour = { id: 1n, factor: 1 };
const day = { id: 2n, factor: 8 };

describe('invoice timesheet aggregates (account_move.py:17-44)', () => {
  test('counts per invoice', () => {
    expect([...computeMoveTimesheetCounts([1n, 1n, 2n])]).toEqual([
      [1n, 2],
      [2n, 1],
    ]);
  });

  // Odoo case: test_timesheet_hours_delivered_rounding (test_sale_service.py).
  test('total duration converts then rounds', () => {
    expect(
      computeMoveTimesheetTotalDuration({
        unitAmountSum: 2,
        projectTimeUom: day,
        encodeUom: hour,
        digits: 2,
      }),
    ).toBe(16);
  });
});

describe('analytic line domains (account_move.py:77-91)', () => {
  test('services exclude timesheets', () => {
    expect(getServicesAnalyticLineDomain([['move_id', '=', 1]])).toEqual([
      '&',
      ['move_id', '=', 1],
      ['project_id', '=', false],
    ]);
  });

  test('the invoiced lines domain takes the period bounds', () => {
    expect(
      getInvoicedLinesDomain({
        baseDomain: [['so_line', 'in', [1n]]],
        startDate: '2026-01-01',
        endDate: null,
      }),
    ).toEqual(['&', ['so_line', 'in', [1n]], ['date', '>=', '2026-01-01']]);
    expect(getInvoicedLinesDomain({ baseDomain: [], startDate: null, endDate: null })).toEqual([]);
  });
});

describe('getCreditNoteTimesheetsToClear (action_post, :66-75)', () => {
  // Odoo case: test_linked_timesheet_after_invoice_reversal
  // (test_sale_timesheet.py): a refunded invoice releases its timesheets.
  test('timesheets of the reversed invoice and credit note sale lines', () => {
    const timesheets = [
      { id: 1n, reinvoiceMoveId: 5n, soLineId: 10n, hasProject: true },
      { id: 2n, reinvoiceMoveId: 5n, soLineId: 11n, hasProject: true },
      { id: 3n, reinvoiceMoveId: 5n, soLineId: 10n, hasProject: false },
      { id: 4n, reinvoiceMoveId: 6n, soLineId: 10n, hasProject: true },
      { id: 5n, reinvoiceMoveId: null, soLineId: 10n, hasProject: true },
    ];
    expect(
      getCreditNoteTimesheetsToClear({
        creditNoteReversedEntryIds: [5n],
        creditNoteSaleLineIds: [10n],
        timesheets,
      }),
    ).toEqual([1n]);
  });
});

describe('planInvoiceLineUnlinkTimesheets (account_move_line.py:8-38)', () => {
  // Odoo case: test_unlink_timesheet (test_sale_timesheet.py): deleting the
  // draft invoice line unlinks its timesheet.
  test('clears the timesheets whose sale line is on the deleted invoice line', () => {
    expect(
      planInvoiceLineUnlinkTimesheets({
        moveLineRows: [{ moveId: 1n, saleLineIds: [10n, 11n] }],
        timesheetRows: [
          { reinvoiceMoveId: 1n, soLineId: 10n, timesheetIds: [100n, 101n] },
          { reinvoiceMoveId: 1n, soLineId: 12n, timesheetIds: [102n] },
          { reinvoiceMoveId: 2n, soLineId: 10n, timesheetIds: [103n] },
        ],
      }),
    ).toEqual([100n, 101n]);
  });
});

describe('planReversalTimesheetRelink (account_move_reversal.py:8-25)', () => {
  // Odoo case: test_linked_timesheet_after_invoice_reversal: the modify
  // reversal relinks the timesheets to the new invoice.
  test('relinks the timesheets of the reversed invoices to the new lines', () => {
    expect(
      planReversalTimesheetRelink({
        isModify: true,
        invoiceMoveIds: [5n],
        timesheets: [
          { id: 1n, soLineId: 10n, reinvoiceMoveId: 5n },
          { id: 2n, soLineId: 11n, reinvoiceMoveId: 5n },
          { id: 3n, soLineId: 10n, reinvoiceMoveId: 6n },
        ],
        newInvoiceLines: [
          { moveId: 7n, saleLineIds: [10n] },
          { moveId: 8n, saleLineIds: [11n] },
        ],
      }),
    ).toEqual([
      { timesheetId: 1n, moveId: 7n },
      { timesheetId: 2n, moveId: 8n },
    ]);
  });

  test('a plain reversal relinks nothing', () => {
    expect(
      planReversalTimesheetRelink({
        isModify: false,
        invoiceMoveIds: [5n],
        timesheets: [{ id: 1n, soLineId: 10n, reinvoiceMoveId: 5n }],
        newInvoiceLines: [{ moveId: 7n, saleLineIds: [10n] }],
      }),
    ).toEqual([]);
  });
});

describe('filterDynamicAttachmentPlaceholders (account_move_send.py:9-17)', () => {
  // Odoo case: test_invoice_timesheet_report_filtering
  // (test_sale_timesheet_report.py).
  test('the timesheet report placeholder follows the invoice timesheets', () => {
    const placeholders = [
      { dynamic_report: 'sale_timesheet.timesheet_report' },
      { dynamic_report: 'account.account_invoices' },
      {},
    ];
    expect(
      filterDynamicAttachmentPlaceholders({
        placeholders,
        timesheetReportName: 'sale_timesheet.timesheet_report',
        hasTimesheets: false,
      }),
    ).toEqual([{ dynamic_report: 'account.account_invoices' }, {}]);
    expect(
      filterDynamicAttachmentPlaceholders({
        placeholders,
        timesheetReportName: 'sale_timesheet.timesheet_report',
        hasTimesheets: true,
      }),
    ).toHaveLength(3);
  });
});
