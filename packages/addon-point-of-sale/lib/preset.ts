// Pure ports of the pos.preset computes and checks of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/pos_preset.py
//   _check_service_fee :33-50
//   _check_slots       :52-57
//   _compute_has_image :86-91

import type { CheckResult, OpaqueId } from './common';

export interface ServiceFeeCheckInput {
  readonly serviceFee: boolean;
  readonly serviceFeeProductId: OpaqueId | null;
  readonly serviceFeeType: 'fixed' | 'percent';
  readonly serviceFeeAmount: number;
}

/** _check_service_fee: a fee needs a product, a percentage stays in 0..1 and the amount is not negative. */
export function checkServiceFee(
  input: ServiceFeeCheckInput,
): CheckResult<'missing-product' | 'percent-range' | 'negative-amount'> {
  if (!input.serviceFee) return { ok: true };
  if (!input.serviceFeeProductId) return { ok: false, reason: 'missing-product' };
  if (
    input.serviceFeeType === 'percent' &&
    !(input.serviceFeeAmount >= 0 && input.serviceFeeAmount <= 1)
  ) {
    return { ok: false, reason: 'percent-range' };
  }
  if (input.serviceFeeAmount < 0) return { ok: false, reason: 'negative-amount' };
  return { ok: true };
}

export interface AttendanceSlot {
  readonly hourFrom: number;
  readonly hourTo: number;
}

/** _check_slots: an attendance interval must start before it ends (on the 24h clock). */
export function checkAttendanceSlots(
  attendances: readonly AttendanceSlot[],
): CheckResult<'start-after-end'> {
  if (attendances.some((attendance) => attendance.hourFrom % 24 >= attendance.hourTo % 24)) {
    return { ok: false, reason: 'start-after-end' };
  }
  return { ok: true };
}
