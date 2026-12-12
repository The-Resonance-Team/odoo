// Pure ports of event.registration status, display and attendance actions.
// Source: odoo-old/addons/event/models/event_registration.py (pinned
// 67611077d3ee):
//   register_attendee                  :246-272
//   _compute_display_name              :309-317
//   action_attend_event                :327-346
//   action_cancel_last_sub_registration :354-373
// The search, copies, writes, messages and cancels stay in the caller.

import type { RegistrationState } from './types';

export type AttendeeScanStatus =
  | 'canceled_registration'
  | 'unconfirmed_registration'
  | 'not_ongoing_event'
  | 'need_manual_confirmation'
  | 'confirmed_registration'
  | 'already_registered';

export interface AttendeeScanValues {
  readonly found: boolean;
  readonly state: RegistrationState;
  readonly eventFinished: boolean;
  /** `attendee.event_id.id`. */
  readonly attendeeEventId: bigint;
  /** The event id given to the scan; null when absent (Odoo False). */
  readonly scannedEventId: bigint | null;
}

export type AttendeeScanResult =
  | { readonly error: 'invalid_ticket' }
  | {
      readonly status: AttendeeScanStatus;
      /** True when Odoo calls `action_attend_event` before returning. */
      readonly attendEvent: boolean;
    };

/**
 * `register_attendee` (:246-272): the status of a scanned barcode. The order
 * matters: a done registration on a finished event reports
 * not_ongoing_event, not already_registered.
 */
export function computeAttendeeScan(values: AttendeeScanValues): AttendeeScanResult {
  if (!values.found) {
    return { error: 'invalid_ticket' };
  }
  if (values.state === 'cancel') {
    return { status: 'canceled_registration', attendEvent: false };
  }
  if (values.state === 'draft') {
    return { status: 'unconfirmed_registration', attendEvent: false };
  }
  if (values.eventFinished) {
    return { status: 'not_ongoing_event', attendEvent: false };
  }
  if (values.state !== 'done') {
    if (values.scannedEventId && values.attendeeEventId !== values.scannedEventId) {
      return { status: 'need_manual_confirmation', attendEvent: false };
    }
    return { status: 'confirmed_registration', attendEvent: true };
  }
  return { status: 'already_registered', attendEvent: false };
}

/**
 * `_compute_display_name` (:309-317): the attendee name, else `#id` for a
 * saved registration, else "New" (English; Odoo translates it).
 */
export function computeRegistrationDisplayName(name: string | null, id: bigint | null): string {
  if (name) {
    return name;
  }
  return id ? `#${id}` : 'New';
}

export type AttendEventAction = 'set-done' | 'copy-sub-registration';

export interface AttendEventPlan {
  readonly action: AttendEventAction;
  /** The copy's `main_registration_id`; null unless a sub-registration is created. */
  readonly mainRegistrationId: bigint | null;
}

/**
 * `action_attend_event` (:327-346): with more than one remaining entry Odoo
 * copies the registration as a done sub-registration of this one; otherwise
 * it marks this registration done.
 */
export function planAttendEvent(registrationId: bigint, remainingEntries: number): AttendEventPlan {
  if (remainingEntries > 1) {
    return { action: 'copy-sub-registration', mainRegistrationId: registrationId };
  }
  return { action: 'set-done', mainRegistrationId: null };
}

export interface MainRegistrationRow {
  readonly id: bigint;
  readonly mainRegistrationId: bigint | null;
}

export interface SubRegistrationRow {
  readonly id: bigint;
  readonly mainRegistrationId: bigint;
  readonly state: RegistrationState;
}

export interface CancelLastSubRegistrationPlan {
  /** The UserError message, or null when the plan can run. */
  readonly error: string | null;
  /** The last done sub-registration id of each main registration, in input order. */
  readonly cancelIds: readonly bigint[];
}

/**
 * `action_cancel_last_sub_registration` (:354-373): a sub-registration is an
 * error (the message carries the Python id list); otherwise the highest-id
 * done sub-registration of each main registration is cancelled.
 */
export function planCancelLastSubRegistration(
  mains: readonly MainRegistrationRow[],
  subs: readonly SubRegistrationRow[],
): CancelLastSubRegistrationPlan {
  const subMains = mains.filter((main) => main.mainRegistrationId != null);
  if (subMains.length > 0) {
    const ids = `[${subMains.map((main) => main.id).join(', ')}]`;
    return {
      error: `You cannot cancel the last attendance of the sub-registration with id: ${ids}. Please try again from the original registration of this attendee.`,
      cancelIds: [],
    };
  }
  const lastDoneByMain = new Map<bigint, bigint>();
  for (const sub of subs) {
    if (sub.state !== 'done') {
      continue;
    }
    const current = lastDoneByMain.get(sub.mainRegistrationId);
    if (current === undefined || sub.id > current) {
      lastDoneByMain.set(sub.mainRegistrationId, sub.id);
    }
  }
  return {
    error: null,
    cancelIds: mains.flatMap((main) => {
      const id = lastDoneByMain.get(main.id);
      return id === undefined ? [] : [id];
    }),
  };
}
