// Pure ports of event.slot seats and unlink guard.
// Source: odoo-old/addons/event/models/event_slot.py (pinned 67611077d3ee)
//   _compute_is_sold_out          :106-109
//   _compute_seats                :111-139 (shared aggregation in seats.ts)
//   _unlink_except_if_registrations :141-146

import { computeSeatsFromCounts, type SeatsValues } from './seats';

export interface SlotSeatsInput {
  /** Active registrations per state; only open and done count. */
  readonly countsByState: Readonly<Record<string, number>>;
  /** `event_id.seats_max`. */
  readonly eventSeatsMax: number;
}

/** `_compute_seats` (:111-139): the event's seat maximum applies to each slot. */
export function computeSlotSeats(input: SlotSeatsInput): SeatsValues {
  return computeSeatsFromCounts(input.countsByState, input.eventSeatsMax);
}

export interface SlotSoldOutInput {
  readonly eventSeatsLimited: boolean;
  readonly seatsAvailable: number;
}

/** `_compute_is_sold_out` (:106-109). */
export function computeSlotIsSoldOut(input: SlotSoldOutInput): boolean {
  return input.eventSeatsLimited && !input.seatsAvailable;
}

export interface SlotUnlinkCheckInput {
  /** `len(slot.registration_ids)`. */
  readonly registrationCount: number;
  readonly displayNames: readonly string[];
}

/** `_unlink_except_if_registrations` (:141-146). */
export function checkSlotUnlink(input: SlotUnlinkCheckInput): string | null {
  if (input.registrationCount === 0) {
    return null;
  }
  return (
    'The following slots cannot be deleted while they have one or more registrations linked to them:\n- ' +
    input.displayNames.join('\n- ')
  );
}
