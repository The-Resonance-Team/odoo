// Order-level decisions of the FBR submission.
// Source: odoo-old/addons/l10n_pk_edi_pos/models/pos_order.py at Odoo 20
// commit 67611077d3ee, and point_of_sale/models/pos_order.py for is_refund.

import {
  FBR_DONE_STATES,
  type PkFbrState,
  type PkOrderIdentity,
  type PkPosConfig,
  type PkPosOrder,
} from './types';

/**
 * `_l10n_pk_edi_pos_usin` (models/pos_order.py:185-187): the POS reference,
 * or the order name when it is empty, with every space removed.
 */
export function pkOrderUsin(order: PkOrderIdentity): string {
  return (order.posReference || order.name).replaceAll(' ', '');
}

/**
 * `is_refund_or_negative` (point_of_sale/models/pos_order.py:412-413): the
 * order is a refund or its total is negative.
 */
export function pkIsRefundOrNegative(order: Pick<PkPosOrder, 'isRefund' | 'amountTotal'>): boolean {
  return order.isRefund === true || order.amountTotal < 0;
}

/** `DONE_STATES` membership (models/pos_order.py:15): a done order is never sent again. */
export function pkIsDone(state: PkFbrState | null | undefined): boolean {
  return state != null && FBR_DONE_STATES.includes(state);
}

/** `'test'` in the FBR sandbox, else `'prod'` (models/pos_order.py:321). */
export function pkPosMode(config: Pick<PkPosConfig, 'sandbox'>): 'test' | 'prod' {
  return config.sandbox ? 'test' : 'prod';
}

/**
 * The condition `action_pos_order_paid` adds after the paid transition
 * (models/pos_order.py:364-368): an enabled Pakistani config sends the order,
 * unless it is already done.
 */
export function pkShouldSendOnPaid(order: PkPosOrder): boolean {
  return order.config.enabled && order.countryCode === 'PK' && !pkIsDone(order.state);
}

/**
 * `action_l10n_pk_edi_pos_resend` filter (models/pos_order.py:360-362):
 * every order whose state is not done is sent again.
 */
export function pkResendable(order: Pick<PkPosOrder, 'state'>): boolean {
  return !pkIsDone(order.state);
}
