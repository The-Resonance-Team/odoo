/**
 * Document inputs for ADR 0011 tax document date resolution. The service
 * resolves these from the database; the policy that consumes them is pure.
 * Intentional new behavior of this rewrite, not Odoo parity.
 */

/**
 * An account.move. Its date fields are `@db.Date` columns: Prisma returns
 * them as JS Dates at UTC midnight, so the calendar day is timezone-free.
 */
export interface AccountMoveDocumentInput {
  readonly kind: 'account_move';
  /** `move_type`; closed selection: entry, out_invoice, out_refund, in_invoice, in_refund, out_receipt, in_receipt. */
  readonly moveType: string;
  /** `state`; closed selection: draft, posted, cancel. */
  readonly state: string;
  /** Accounting `date`; NOT NULL on account.move. */
  readonly date: Date;
  /** `invoice_date`; nullable. */
  readonly invoiceDate: Date | null;
  /** `taxable_supply_date`; nullable. */
  readonly taxableSupplyDate: Date | null;
}

/**
 * A sale.order or purchase.order. `date_order` is a Timestamptz: an absolute
 * instant that must be converted to a calendar day in a timezone.
 */
export interface OrderDocumentInput {
  readonly kind: 'sale_order' | 'purchase_order';
  /** `date_order`; NOT NULL. */
  readonly dateOrder: Date;
  /**
   * The partner's `timezone` (Odoo `res.partner.tz`). Null or empty means
   * UTC, the Odoo rule when no timezone is set.
   */
  readonly partnerTimezone: string | null;
}

/**
 * A point-of-sale order (ADR 0011 lists POS documents). `date_order` is
 * nullable in this schema although Odoo requires it: a null fails closed,
 * never an invented day.
 */
export interface PosOrderDocumentInput {
  readonly kind: 'pos_order';
  readonly dateOrder: Date | null;
  /** The partner's `timezone`, as for the other order documents. */
  readonly partnerTimezone: string | null;
}

export type DocumentInput = AccountMoveDocumentInput | OrderDocumentInput | PosOrderDocumentInput;
