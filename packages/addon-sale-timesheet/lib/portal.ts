// Pure ports of the sale_timesheet portal controller decisions.
// Source: odoo-old/addons/sale_timesheet/controllers/portal.py
// (pinned 67611077d3ee)
//   _invoice_get_page_view_values :16-30
//   _get_searchbar_inputs        :57-63
//   _get_searchbar_groupby       :65-71
//   _get_search_domain           :73-82
//   _get_searchbar_sortings      :84-89
//   _task_get_page_view_values (titles) :91-121
//   _sale_order_get_page_view_values :129-140
// The HTTP layer, searches and rendering stay with the caller.

import { and, or, type Domain } from './domain';
import { getTimesheetSaleDomain } from './timesheet-domains';

/** `_invoice_get_page_view_values` (:16-30): the portal and sale domains combined. */
export function getInvoiceTimesheetDomain(values: {
  readonly portalDomain: Domain;
  readonly orderLineIds: readonly bigint[];
  readonly invoiceIds: readonly bigint[];
}): Domain {
  return and(
    values.portalDomain,
    getTimesheetSaleDomain({
      orderLineIds: values.orderLineIds,
      invoiceIds: values.invoiceIds,
    }),
  );
}

export interface SearchbarEntry {
  readonly label: string;
  readonly sequence?: number;
  readonly input?: string;
}

/** `_get_searchbar_inputs` (:57-63): the base inputs plus sale line and invoice. */
export function getSearchbarInputs(
  base: Readonly<Record<string, SearchbarEntry>>,
): Record<string, SearchbarEntry> {
  return {
    ...base,
    so: { input: 'so', label: 'Search in Sales Order Item', sequence: 50 },
    invoice: { input: 'invoice', label: 'Search in Invoice', sequence: 80 },
  };
}

/** `_get_searchbar_groupby` (:65-71): the base groups plus sale line and invoice. */
export function getSearchbarGroupby(
  base: Readonly<Record<string, SearchbarEntry>>,
): Record<string, SearchbarEntry> {
  return {
    ...base,
    so_line: { label: 'Sales Order Item', sequence: 80 },
    reinvoice_move_id: { label: 'Invoice', sequence: 90 },
  };
}

/** `_get_searchbar_sortings` (:84-89): the base sortings plus sale line and invoice. */
export function getSearchbarSortings(
  base: Readonly<Record<string, SearchbarEntry>>,
): Record<string, SearchbarEntry> {
  return {
    ...base,
    so_line: { label: 'Sales Order Item' },
    reinvoice_move_id: { label: 'Invoice' },
  };
}

export interface PortalSearchDomainInput {
  readonly searchIn: string;
  readonly search: string;
  readonly baseDomain: Domain;
  /** `invoices.invoice_line_ids.sale_line_ids` for the invoice search. */
  readonly invoiceOrderLineIds: readonly bigint[];
  readonly invoiceIds: readonly bigint[];
}

/**
 * `_get_search_domain` (:73-82): a sale line search matches its name or its
 * order name; an invoice search reuses the timesheet sale domain; any other
 * search is the base one.
 */
export function getPortalSearchDomain(input: PortalSearchDomainInput): Domain {
  if (input.searchIn === 'so') {
    return or(
      [['so_line', 'ilike', input.search]],
      [['so_line.order_id.name', 'ilike', input.search]],
    );
  }
  if (input.searchIn === 'invoice') {
    return getTimesheetSaleDomain({
      orderLineIds: input.invoiceOrderLineIds,
      invoiceIds: input.invoiceIds,
    });
  }
  return input.baseDomain;
}

/** `_sale_order_get_page_view_values` (:129-140): the portal timesheets of the order lines. */
export function getSaleOrderTimesheetDomain(values: {
  readonly portalDomain: Domain;
  readonly orderLineIds: readonly bigint[];
}): Domain {
  return and(values.portalDomain, [['so_line', 'in', [...values.orderLineIds]]]);
}

/** The sale order portal link title (:99-101): a quotation until confirmed. */
export function getSaleOrderPortalTitle(state: string): 'Quotation' | 'Sales Order' {
  return state === 'draft' || state === 'sent' ? 'Quotation' : 'Sales Order';
}

/** The invoice portal link title and URL (:110-118): one invoice or a list. */
export function getInvoicePortalLink(values: {
  readonly taskId: bigint;
  readonly invoiceCount: number;
  /** `moves.get_portal_url()` for the single invoice, resolved by the caller. */
  readonly singleInvoicePortalUrl: string;
}): { readonly title: 'Invoice' | 'Invoices'; readonly url: string } {
  if (values.invoiceCount === 1) {
    return { title: 'Invoice', url: values.singleInvoicePortalUrl };
  }
  return { title: 'Invoices', url: `/my/tasks/${values.taskId}/orders/invoices` };
}
