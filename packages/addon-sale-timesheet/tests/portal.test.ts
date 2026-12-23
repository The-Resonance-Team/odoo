import { describe, expect, test } from 'bun:test';

import {
  getInvoicePortalLink,
  getInvoiceTimesheetDomain,
  getPortalSearchDomain,
  getSaleOrderPortalTitle,
  getSaleOrderTimesheetDomain,
  getSearchbarGroupby,
  getSearchbarInputs,
  getSearchbarSortings,
} from '../index';

// Odoo 20 source: odoo-old/addons/sale_timesheet/controllers/portal.py
// _invoice_get_page_view_values :16-30, _get_searchbar_inputs :57-63,
// _get_searchbar_groupby :65-71, _get_search_domain :73-82,
// _get_searchbar_sortings :84-89, _task_get_page_view_values titles :91-121,
// _sale_order_get_page_view_values :129-140.

describe('getInvoiceTimesheetDomain (_invoice_get_page_view_values, :16-30)', () => {
  // Odoo case: test_sale_timesheet_linked_to_draft_sol_portal
  // (test_sale_timesheet_portal.py).
  test('the portal domain and the sale domain are combined', () => {
    expect(
      getInvoiceTimesheetDomain({
        portalDomain: [['billable_type', 'in', ['04_billable_time']]],
        orderLineIds: [1n],
        invoiceIds: [5n],
      }),
    ).toEqual([
      '&',
      ['billable_type', 'in', ['04_billable_time']],
      '|',
      '&',
      ['reinvoice_move_id', 'in', [5n]],
      ['billable_type', 'in', ['04_billable_time', '09_non_billable']],
      '&',
      ['billable_type', '=', '02_billable_fixed'],
      '&',
      ['so_line', 'in', [1n]],
      ['reinvoice_move_id', '=', false],
    ]);
  });
});

describe('searchbar maps (:57-89)', () => {
  test('inputs add the sale line and invoice searches', () => {
    expect(getSearchbarInputs({ date: { label: 'Date' } })).toEqual({
      date: { label: 'Date' },
      so: { input: 'so', label: 'Search in Sales Order Item', sequence: 50 },
      invoice: { input: 'invoice', label: 'Search in Invoice', sequence: 80 },
    });
  });

  test('groupby and sortings add the sale line and invoice', () => {
    expect(getSearchbarGroupby({})).toEqual({
      so_line: { label: 'Sales Order Item', sequence: 80 },
      reinvoice_move_id: { label: 'Invoice', sequence: 90 },
    });
    expect(getSearchbarSortings({})).toEqual({
      so_line: { label: 'Sales Order Item' },
      reinvoice_move_id: { label: 'Invoice' },
    });
  });
});

describe('getPortalSearchDomain (_get_search_domain, :73-82)', () => {
  test('a sale line search matches the line or its order', () => {
    expect(
      getPortalSearchDomain({
        searchIn: 'so',
        search: 'SO001',
        baseDomain: [],
        invoiceOrderLineIds: [],
        invoiceIds: [],
      }),
    ).toEqual(['|', ['so_line', 'ilike', 'SO001'], ['so_line.order_id.name', 'ilike', 'SO001']]);
  });

  test('an invoice search reuses the sale domain', () => {
    expect(
      getPortalSearchDomain({
        searchIn: 'invoice',
        search: 'INV/1',
        baseDomain: [],
        invoiceOrderLineIds: [1n],
        invoiceIds: [5n],
      }),
    ).toContainEqual(['reinvoice_move_id', 'in', [5n]]);
  });

  test('another search keeps the base domain', () => {
    expect(
      getPortalSearchDomain({
        searchIn: 'date',
        search: '2026',
        baseDomain: [['date', 'ilike', '2026']],
        invoiceOrderLineIds: [],
        invoiceIds: [],
      }),
    ).toEqual([['date', 'ilike', '2026']]);
  });
});

describe('getSaleOrderTimesheetDomain (:129-140)', () => {
  // Odoo case: test_portal_sale_order_timesheet_visibility
  // (test_sale_timesheet.py).
  test('the portal domain is restricted to the order lines', () => {
    expect(
      getSaleOrderTimesheetDomain({
        portalDomain: [['so_line', '!=', false]],
        orderLineIds: [1n, 2n],
      }),
    ).toEqual(['&', ['so_line', '!=', false], ['so_line', 'in', [1n, 2n]]]);
  });
});

describe('portal link titles (:91-121)', () => {
  test('a draft or sent order is a quotation', () => {
    expect(getSaleOrderPortalTitle('draft')).toBe('Quotation');
    expect(getSaleOrderPortalTitle('sent')).toBe('Quotation');
    expect(getSaleOrderPortalTitle('sale')).toBe('Sales Order');
  });

  test('one invoice links to it, several link to the list', () => {
    expect(
      getInvoicePortalLink({
        taskId: 3n,
        invoiceCount: 1,
        singleInvoicePortalUrl: '/my/invoices/5',
      }),
    ).toEqual({ title: 'Invoice', url: '/my/invoices/5' });
    expect(
      getInvoicePortalLink({
        taskId: 3n,
        invoiceCount: 2,
        singleInvoicePortalUrl: '/my/invoices/5',
      }),
    ).toEqual({ title: 'Invoices', url: '/my/tasks/3/orders/invoices' });
  });
});
