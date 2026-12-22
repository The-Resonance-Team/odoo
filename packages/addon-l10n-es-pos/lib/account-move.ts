// Pure port of the Spain POS extension of the account move invoice type.
//
// Source: odoo-old/addons/l10n_es_pos/models/account_move.py (Odoo 20 @
// 67611077d3ee). The base `l10n_es` compute, the ORM and the stored field stay
// in the caller: this function decides the value the POS extension overrides.

export interface PosOrderInvoiceTypeInput {
  /** `move.pos_order_ids` is not empty. */
  readonly fromPosOrder: boolean;
  /** `move.move_type`. */
  readonly moveType: string;
  /** `move.pos_order_ids[0].is_l10n_es_simplified_invoice`. */
  readonly isSimplified: boolean;
  /** The value computed by `l10n_es` before this extension. */
  readonly currentType: string | null;
}

/**
 * `_compute_l10n_es_invoice_type` extension (account_move.py:8-17): for a move
 * created by a POS order, the first order's simplified flag decides the type:
 * F2/F1 for invoices (sale or purchase) and R5/R4 for refunds. Moves without
 * POS orders and other move types keep the `l10n_es` value. Odoo's Selection
 * `False` is null here.
 */
export function posOrderInvoiceType(input: PosOrderInvoiceTypeInput): string | null {
  if (!input.fromPosOrder) {
    return input.currentType;
  }
  if (input.moveType === 'out_invoice' || input.moveType === 'in_invoice') {
    return input.isSimplified ? 'F2' : 'F1';
  }
  if (input.moveType === 'out_refund' || input.moveType === 'in_refund') {
    return input.isSimplified ? 'R5' : 'R4';
  }
  return input.currentType;
}
