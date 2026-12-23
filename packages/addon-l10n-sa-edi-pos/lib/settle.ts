// Settlement/deposit line detection shared by pos.order and account.move.
//
// Source: odoo-old/addons/l10n_sa_edi_pos/models/pos_order.py:10-18 and
// models/account_move.py:14-22 (Odoo 20 @ 67611077d3ee). `pos_settle_due` is an
// enterprise addon: when it is not installed the `_is_settle_or_deposit`
// method does not exist and every check is false.

/** The capability flag and the per-line decisions of one order. */
export interface SettleLineFlags {
  /** `hasattr(env['pos.order.line'], '_is_settle_or_deposit')`. */
  readonly methodAvailable: boolean;
  /** `line._is_settle_or_deposit()` per line, in order. */
  readonly lines: readonly boolean[];
}

/**
 * `_is_settle_or_deposit_order` (pos_order.py:10-18) and
 * `_move_has_settle_or_deposit_pos_order` (account_move.py:14-22): without the
 * pos_settle_due method every line is false; otherwise the order is a
 * settlement or deposit when any line is. The move method flattens
 * `sudo().pos_order_ids.lines` into the same line list.
 */
export function hasSettleOrDepositLine(input: SettleLineFlags): boolean {
  return input.methodAvailable && input.lines.some(Boolean);
}
