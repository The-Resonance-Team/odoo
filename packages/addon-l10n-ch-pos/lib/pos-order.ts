// Pure port of the Swiss POS order decisions.
//
// Source: odoo-old/addons/l10n_ch_pos/models/pos_order.py (Odoo 20 @
// 67611077d3ee). Recordsets, ORM computes, payments and writes stay in the
// caller: these functions decide the invoice bank partner from plain values.

/** A record id, or Odoo's `False` as null. */
export type Id = number;

/** The values one `pos.order` contributes to `_get_partner_bank_id`. */
export interface PosOrderBankValues {
  /** `order.company_id.country_code`; null when the company has no country. */
  readonly companyCountryCode: string | null;
  /**
   * `order.payment_ids.payment_method_id.journal_id.id`, one entry per
   * payment; null when that journal is unset (a pay-later/customer-account
   * method has none).
   */
  readonly paymentMethodJournalIds: readonly (Id | null)[];
}

/**
 * `swiss_order = self.filtered(lambda o: o.company_id.country_code == 'CH')`
 * (l10n_ch_pos/models/pos_order.py:10): an order is Swiss when its company's
 * country code is exactly `CH`. Odoo compares the related
 * `res.company.country_code` string; a company without a country gives
 * `False`, modelled as null.
 */
export function isSwissPosOrder(companyCountryCode: string | null): boolean {
  return companyCountryCode === 'CH';
}

/**
 * `has_pay_later = any(not pm.journal_id for pm in
 * swiss_order.payment_ids.mapped('payment_method_id'))`
 * (l10n_ch_pos/models/pos_order.py:12): true when any payment method has no
 * journal. Odoo names it pay later because that method type carries no
 * journal, but the journal Many2one is what is tested, so an unset journal on
 * any other method counts too.
 */
export function hasPaymentMethodWithoutJournal(
  paymentMethodJournalIds: readonly (Id | null)[],
): boolean {
  return paymentMethodJournalIds.some((journalId) => journalId == null);
}

/**
 * `pos.order._get_partner_bank_id` (l10n_ch_pos/models/pos_order.py:8-14):
 * the Swiss POS override of the bank partner put on the generated invoice.
 *
 * `basePartnerBankId` is the `super()` answer
 * (point_of_sale/models/pos_order.py:808-835): a bank id or Odoo's `False`
 * (null). When no order in the recordset is Swiss, the base answer is
 * returned unchanged. When at least one is, the answer is kept only if some
 * payment method of the Swiss orders has no journal; otherwise it is cleared.
 * Odoo filters the recordset and then clears the single returned value, so a
 * mixed-company recordset is cleared too when its Swiss orders have no
 * journal-less payment method: the non-Swiss orders do not protect it.
 */
export function partnerBankId(
  basePartnerBankId: Id | null,
  orders: readonly PosOrderBankValues[],
): Id | null {
  const swissOrders = orders.filter((order) => isSwissPosOrder(order.companyCountryCode));
  if (swissOrders.length === 0) {
    return basePartnerBankId;
  }
  const hasPayLater = swissOrders.some((order) =>
    hasPaymentMethodWithoutJournal(order.paymentMethodJournalIds),
  );
  return hasPayLater ? basePartnerBankId : null;
}
