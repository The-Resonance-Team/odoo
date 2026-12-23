// The submission plan of one POS order.
// Source: odoo-old/addons/l10n_pk_edi_pos/models/pos_order.py:314-368.

import { pkPosCredentials } from './credentials';
import { pkCheckData, pkCheckLines } from './lines';
import { pkPosMode, pkResendable, pkShouldSendOnPaid } from './order';
import { pkGeneratePayload, type PkFbrPayload } from './payload';
import { pkUnexpectedError } from './response';
import type { PkPosOrder } from './types';

export type PkSendPlan =
  | { readonly action: 'skip' }
  | { readonly action: 'blocked'; readonly error: string }
  | { readonly action: 'mark_failed'; readonly error: string }
  | {
      readonly action: 'submit';
      readonly mode: 'test' | 'prod';
      readonly authToken: string;
      readonly payload: PkFbrPayload;
    };

/**
 * `_l10n_pk_edi_pos_send` before the HTTP call (models/pos_order.py:314-327):
 * skip a disabled or non-Pakistani order, stop on a cart error (Odoo raises a
 * UserError there), mark the order failed on missing data, else submit.
 */
export function pkSendPlan(order: PkPosOrder, sandboxToken: string | null = null): PkSendPlan {
  if (!order.config.enabled || order.countryCode !== 'PK') return { action: 'skip' };
  const lineErrors = pkCheckLines(order);
  if (lineErrors.length > 0) return { action: 'blocked', error: lineErrors.join('\n') };
  const errors = pkCheckData(order, sandboxToken);
  if (errors.length > 0) {
    return { action: 'mark_failed', error: errors.map((error) => error.message).join('\n') };
  }
  const { token } = pkPosCredentials(order.config, sandboxToken);
  try {
    return {
      action: 'submit',
      mode: pkPosMode(order.config),
      authToken: token ?? '',
      payload: pkGeneratePayload(order, sandboxToken),
    };
  } catch (error) {
    // The try in _l10n_pk_edi_pos_send also covers the payload generation.
    return { action: 'mark_failed', error: pkUnexpectedError(error) };
  }
}

/**
 * `action_pos_order_paid` after the paid transition (models/pos_order.py:
 * 364-368): an enabled Pakistani order is submitted unless it is done; null
 * means nothing is sent.
 */
export function pkPaidSendPlan(
  order: PkPosOrder,
  sandboxToken: string | null = null,
): PkSendPlan | null {
  if (!pkShouldSendOnPaid(order)) return null;
  return pkSendPlan(order, sandboxToken);
}

/**
 * `action_l10n_pk_edi_pos_resend` (models/pos_order.py:360-362): every order
 * whose state is not done is sent again.
 */
export function pkResendPlans(
  orders: readonly PkPosOrder[],
  sandboxToken: string | null = null,
): PkSendPlan[] {
  return orders
    .filter((order) => pkResendable(order))
    .map((order) => pkSendPlan(order, sandboxToken));
}
