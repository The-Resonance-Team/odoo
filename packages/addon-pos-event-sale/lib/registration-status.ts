// Pure port of pos_event_sale's event.registration status override.
// Source: odoo-old/addons/pos_event_sale/models/event_registration.py
// (pinned 67611077d3ee):
//   _compute_registration_status :14-26
// The super() chain (event_sale, event_product, pos_event), the @api.depends
// and the ORM writes stay with the caller.

import type { RegistrationState } from '@odoo/addon-event';
import { isCurrencyZero } from '@odoo/pkg-currency';

/** `event.registration.sale_status` selection (event_product/models/event_registration.py:7-11). */
export type SaleStatus = 'to_pay' | 'sold' | 'free';

/** The `pos.order` states that mark a linked registration sold (:18). */
export const POS_PAID_ORDER_STATES = ['paid', 'done', 'invoiced'] as const;

export interface PosRegistrationStatusInput {
  /** `pos_order_id.state`; only registrations with a POS order are computed (:17). */
  readonly posOrderState: string;
  /** `pos_order_id.amount_total`. */
  readonly amountTotal: number;
  /** `pos_order_id.currency_id.rounding`. */
  readonly currencyRounding: number;
}

export interface PosRegistrationStatus {
  readonly saleStatus: SaleStatus;
  readonly state: RegistrationState;
}

/**
 * `_compute_registration_status` (:17-26) for one registration linked to a
 * POS order: a paid, done or invoiced order is sold and open; otherwise a
 * zero total at the currency rounding is free and open; anything else is
 * to_pay and draft.
 */
export function computePosRegistrationStatus(
  input: PosRegistrationStatusInput,
): PosRegistrationStatus {
  if ((POS_PAID_ORDER_STATES as readonly string[]).includes(input.posOrderState)) {
    return { saleStatus: 'sold', state: 'open' };
  }
  if (isCurrencyZero(input.amountTotal, input.currencyRounding)) {
    return { saleStatus: 'free', state: 'open' };
  }
  return { saleStatus: 'to_pay', state: 'draft' };
}
