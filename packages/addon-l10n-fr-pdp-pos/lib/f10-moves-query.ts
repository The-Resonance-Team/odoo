// Pure port of the POS entry branch of l10n_fr_pdp_pos's Flow 10 move query.
//
// Source: odoo-old/addons/l10n_fr_pdp_pos/models/res_company.py
// (Odoo 20 @ 67611077d3ee). SQL composition, the date/company conditions
// and parameter binding stay in the caller.

/**
 * The account.move columns the POS entry SELECT filters on, as plain values.
 */
export interface F10MoveFacts {
  readonly moveType: string;
  /** `pos_session_sales_id`: many2one id, or unset. */
  readonly posSessionSalesId?: number | null;
  /** `pos_session_refunds_id`: many2one id, or unset. */
  readonly posSessionRefundsId?: number | null;
  /** `reversed_pos_order_id`: many2one id, or unset. */
  readonly reversedPosOrderId?: number | null;
  readonly state: string;
}

/**
 * The POS entry branch of `_l10n_fr_pdp_get_f10_moves_query`
 * (l10n_fr_pdp_pos/models/res_company.py:12-27): a posted entry move linked
 * to a POS session sale or refund, and not reversed, is part of Flow 10.
 * This is the WHERE clause of the SELECT the addon UNIONs into the parent
 * query; `date_company_conditions` is an input of that query, not of this
 * predicate.
 */
export function isPosEntryTransactionMove(facts: F10MoveFacts): boolean {
  return (
    facts.moveType === 'entry' &&
    ((facts.posSessionSalesId ?? null) !== null || (facts.posSessionRefundsId ?? null) !== null) &&
    (facts.reversedPosOrderId ?? null) === null &&
    facts.state === 'posted'
  );
}
