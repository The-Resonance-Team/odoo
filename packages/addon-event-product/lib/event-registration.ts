// Pure port of event_product's event.registration extension.
// Source: odoo-old/addons/event_product/models/event_registration.py (pinned
// 67611077d3ee)
//   _has_order                   :13-14
//   _compute_registration_status :18-24

import { isTruthy } from './python-value';

import type { RegistrationState } from '@odoo/addon-event';

/** The `sale_status` selection of :7-11. */
export type SaleStatus = 'to_pay' | 'sold' | 'free';

export interface RegistrationStatusInput {
  readonly saleStatus: SaleStatus | null;
  readonly state: RegistrationState | null;
}

export interface RegistrationStatusValues {
  readonly saleStatus: SaleStatus | null;
  readonly state: RegistrationState | null;
}

/**
 * `_compute_registration_status` (:18-24) for `_has_order` returning False
 * (:13-14, the event_product default): an unset sale status becomes 'free'
 * and an unset state 'open'. With `hasOrder` true the compute writes nothing,
 * so the current values are returned; event_sale and pos_event override
 * `_has_order` and own that branch.
 */
export function computeRegistrationStatus(
  registrations: readonly RegistrationStatusInput[],
  hasOrder = false,
): RegistrationStatusValues[] {
  if (hasOrder) {
    return registrations.map((reg) => ({ saleStatus: reg.saleStatus, state: reg.state }));
  }
  return registrations.map((reg) => ({
    saleStatus: isTruthy(reg.saleStatus) ? reg.saleStatus : 'free',
    state: isTruthy(reg.state) ? reg.state : 'open',
  }));
}
