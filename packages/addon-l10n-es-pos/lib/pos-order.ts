// Pure port of the Spain POS order decisions.
//
// Source: odoo-old/addons/l10n_es_pos/models/pos_order.py and the frontend
// patch static/src/app/models/pos_order.js (Odoo 20 @ 67611077d3ee).
// Recordsets, ORM computes, RPC calls and writes stay in the caller: these
// functions decide field values and whether a write is needed.

import { roundCurrency } from '@odoo/pkg-currency';

import type { Id } from './types';

/**
 * `_compute_l10n_es_simplified_invoice_number` (pos_order.py:10-16): a
 * simplified invoice is numbered by its linked account move; any other order
 * has no number (Odoo's Char `False` is null here). An empty account move
 * yields `False` in Odoo too, so a null move name is kept.
 */
export function simplifiedInvoiceNumber(
  isSimplified: boolean,
  accountMoveName: string | null,
): string | null {
  return isSimplified ? accountMoveName : null;
}

export interface InvoicePartnerInput {
  /** `order.partner_id`. */
  readonly partnerId: Id | null;
  readonly isSpanish: boolean;
  readonly isSimplified: boolean;
  /** `order.account_move`. */
  readonly accountMoveId: Id | null;
  readonly toInvoice: boolean;
  /** `config.simplified_partner_id`. */
  readonly simplifiedPartnerId: Id;
}

/**
 * `_generate_pos_order_invoice` (pos_order.py:18-28): before invoicing, a
 * Spanish simplified order without a partner gets the simplified invoice
 * partner. Orders that already have a move, do not request an invoice, or are
 * not simplified are skipped, and an existing partner is never replaced. A
 * non-Spanish POS returns the partner unchanged.
 */
export function invoicePartnerId(input: InvoicePartnerInput): Id | null {
  if (!input.isSpanish) {
    return input.partnerId;
  }
  if (input.accountMoveId != null || !input.toInvoice || !input.isSimplified) {
    return input.partnerId;
  }
  return input.partnerId ?? input.simplifiedPartnerId;
}

export interface InvoiceJournalInput {
  /** `config.journal_id` from `_prepare_invoice_vals`. */
  readonly journalId: Id | null;
  readonly isSpanish: boolean;
  readonly isSimplified: boolean;
  /** `config.l10n_es_simplified_invoice_journal_id`. */
  readonly simplifiedJournalId: Id | null;
}

/**
 * `_prepare_invoice_vals` (pos_order.py:30-34): a Spanish simplified invoice
 * is posted in the simplified invoice journal instead of the POS journal.
 * Odoo reads `.id` of the Many2one, so an unset simplified journal gives
 * `False` rather than keeping the POS journal.
 */
export function invoiceJournalId(input: InvoiceJournalInput): Id | null {
  return input.isSpanish && input.isSimplified ? input.simplifiedJournalId : input.journalId;
}

/**
 * `get_invoice_name` (pos_order.py:36-37), called from
 * `beforePostPushOrderResolve`
 * (static/src/app/utils/order_payment_validation.js:12-20): after the order is
 * synced, a Spanish POS copies `account_move.name` onto `order.invoice_name`;
 * other POS leave it untouched. Undefined means "do not assign".
 */
export function orderInvoiceName(
  isSpanish: boolean,
  accountMoveName: string | null,
): string | null | undefined {
  return isSpanish ? accountMoveName : undefined;
}

export interface SimplifiedInvoiceAmountInput {
  readonly isSpanish: boolean;
  /** `order.priceIncl`. */
  readonly priceIncl: number;
  /** `currency.rounding` of the order currency. */
  readonly currencyRounding: number;
  /** `company.l10n_es_simplified_invoice_limit` (Odoo default 400). */
  readonly simplifiedInvoiceLimit: number;
}

/**
 * `canBeSimplifiedInvoiced` (static/src/app/models/pos_order.js:6-12):
 * Spanish POS only, and the currency-rounded price including taxes must be
 * strictly below the company's simplified invoice limit. `roundCurrency` is
 * `res.currency.round`; the comparison is `<`, so an order exactly at the
 * limit is not simplified.
 */
export function canBeSimplifiedInvoiced(input: SimplifiedInvoiceAmountInput): boolean {
  return (
    input.isSpanish &&
    roundCurrency(input.priceIncl, input.currencyRounding) < input.simplifiedInvoiceLimit
  );
}

/**
 * `waitForPushOrder` (static/src/app/models/pos_order.js:13-15): a Spanish
 * POS always waits for the pushed order before post-processing; other POS
 * keep the base answer (false in point_of_sale).
 */
export function waitForPushOrder(isSpanish: boolean, baseValue = false): boolean {
  return isSpanish ? true : baseValue;
}
