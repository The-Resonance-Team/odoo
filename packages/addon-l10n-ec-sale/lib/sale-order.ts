import type { SriPaymentId } from './types';

/** Invoice values written by the l10n_ec_sale `_prepare_invoice` override. */
export interface InvoiceSriPaymentValues {
  readonly l10n_ec_sri_payment_id?: SriPaymentId | null;
}

/**
 * `_prepare_invoice` extension: for an Ecuadorian company, copy the sale
 * order's SRI payment method into the invoice values.
 *
 * Ported from `l10n_ec_sale/models/sale_order.py:14-18`. `countryCode` is
 * `sale.order.country_code`, related to
 * `company_id.account_fiscal_country_id.code` (`sale/models/sale_order.py:436-438`).
 * Odoo writes the key whenever the code is 'EC', even when the many2one is
 * empty (`.id` is False), and writes nothing otherwise.
 */
export function prepareInvoiceSriPaymentValues(
  countryCode: string | null | undefined,
  sriPaymentId: SriPaymentId | null,
): InvoiceSriPaymentValues {
  if (countryCode !== 'EC') return {};
  return { l10n_ec_sri_payment_id: sriPaymentId };
}

/**
 * The SRI payment method `_create_invoices` propagates to an invoice from its
 * transactions.
 *
 * Ported from `l10n_ec_sale/models/sale_order.py:20-29`. Odoo maps
 * `payment_method_id.l10n_ec_sri_payment_id` over `move.transaction_ids`: the
 * recordset union drops duplicates and empty many2ones, and the invoice is
 * only written when exactly one record remains. Returning null therefore
 * means "leave the invoice value unchanged", not "set it to null".
 */
export function invoiceSriPaymentFromTransactions(
  transactionSriPaymentIds: readonly (SriPaymentId | null | undefined)[],
): SriPaymentId | null {
  const distinct = new Set<SriPaymentId>();
  for (const id of transactionSriPaymentIds) {
    if (id !== null && id !== undefined) distinct.add(id);
  }
  if (distinct.size !== 1) return null;
  return distinct.values().next().value ?? null;
}
