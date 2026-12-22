// Journal selection for website sale orders.
//
// Source: odoo-old/addons/l10n_es_website_sale/models/sale_order.py:8-14
// (Odoo 20 @ 67611077d3ee).
import { esIsBelowSimplifiedInvoiceLimit } from './limits';

export interface JournalComputeOrder {
  /** `bool(order.website_id)` (sale_order.py:10). */
  readonly hasWebsite: boolean;
  /** `bool(order.journal_id)` (sale_order.py:10). */
  readonly hasJournal: boolean;
  /** `order.amount_total` (sale_order.py:12). */
  readonly amountTotal: number;
  /** `order.company_id.l10n_es_simplified_invoice_limit` (sale_order.py:12). */
  readonly companySimplifiedInvoiceLimit: number;
}

/**
 * What `_compute_journal_id` does with one order after this addon's override
 * (sale_order.py:10-14):
 *
 * - `assign-website-simplified-journal`: the order has a website and no journal
 *   and is strictly below the limit, so it takes the website's simplified
 *   journal.
 * - `skip-base-compute`: the order has a website and no journal but is at or
 *   above the limit; it is excluded from `super()` too, so no journal is set.
 * - `run-base-compute`: every other order keeps the base compute.
 */
export type JournalComputePlan =
  | 'assign-website-simplified-journal'
  | 'skip-base-compute'
  | 'run-base-compute';

/**
 * `_compute_journal_id` (sale_order.py:8-14), reduced to the per-order
 * decision. The recordset filtering and the `journal_id` assignment are ORM
 * work; the caller reads `website_id.simplified_invoice_journal_id` itself.
 */
export function esJournalComputePlan(order: JournalComputeOrder): JournalComputePlan {
  if (!order.hasWebsite || order.hasJournal) {
    return 'run-base-compute';
  }
  return esIsBelowSimplifiedInvoiceLimit(order.amountTotal, order.companySimplifiedInvoiceLimit)
    ? 'assign-website-simplified-journal'
    : 'skip-base-compute';
}
