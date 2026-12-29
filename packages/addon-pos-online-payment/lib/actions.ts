// Pure action values shared by payment_transaction.py and account_payment.py
// `action_view_pos_order`.

export interface PosOrderAction {
  name: string;
  type: 'ir.actions.act_window';
  res_model: 'pos.order';
  target: 'current';
  res_id: number;
  view_mode: 'form';
}

/** The window action opening the POS order linked to a payment or transaction. */
export function posOrderAction(posOrderId: number): PosOrderAction {
  return {
    name: 'POS Order',
    type: 'ir.actions.act_window',
    res_model: 'pos.order',
    target: 'current',
    res_id: posOrderId,
    view_mode: 'form',
  };
}
