import { describe, expect, test } from 'bun:test';
import {
  computeAttendeeScan,
  computeRegistrationDisplayName,
  planAttendEvent,
  planCancelLastSubRegistration,
} from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_registration.py
// (pinned 67611077d3ee), register_attendee :246-272, _compute_display_name
// :309-317, action_attend_event :327-346 and
// action_cancel_last_sub_registration :354-373. Odoo case:
// odoo-old/addons/event/tests/test_event_internals.py
// (test_registration_remaining_entries); register_attendee has no Odoo case
// in addons/event/tests.

describe('computeAttendeeScan', () => {
  const base = {
    found: true,
    state: 'open' as const,
    eventFinished: false,
    attendeeEventId: 1n,
    scannedEventId: null,
  };

  test('an unknown barcode is an invalid ticket', () => {
    expect(computeAttendeeScan({ ...base, found: false })).toEqual({ error: 'invalid_ticket' });
  });

  test('cancelled and draft registrations are reported as such', () => {
    expect(computeAttendeeScan({ ...base, state: 'cancel' })).toEqual({
      status: 'canceled_registration',
      attendEvent: false,
    });
    expect(computeAttendeeScan({ ...base, state: 'draft' })).toEqual({
      status: 'unconfirmed_registration',
      attendEvent: false,
    });
  });

  test('a finished event wins over the done state', () => {
    expect(computeAttendeeScan({ ...base, state: 'done', eventFinished: true })).toEqual({
      status: 'not_ongoing_event',
      attendEvent: false,
    });
  });

  test('a scan of another event needs manual confirmation', () => {
    expect(computeAttendeeScan({ ...base, scannedEventId: 2n })).toEqual({
      status: 'need_manual_confirmation',
      attendEvent: false,
    });
  });

  test('a matching scan attends the event', () => {
    expect(computeAttendeeScan({ ...base, scannedEventId: 1n })).toEqual({
      status: 'confirmed_registration',
      attendEvent: true,
    });
    expect(computeAttendeeScan(base)).toEqual({
      status: 'confirmed_registration',
      attendEvent: true,
    });
  });

  test('an already attended registration is not attended again', () => {
    expect(computeAttendeeScan({ ...base, state: 'done' })).toEqual({
      status: 'already_registered',
      attendEvent: false,
    });
  });
});

describe('computeRegistrationDisplayName', () => {
  test('the name wins, then #id, then New', () => {
    expect(computeRegistrationDisplayName('Ada', 7n)).toBe('Ada');
    expect(computeRegistrationDisplayName('', 7n)).toBe('#7');
    expect(computeRegistrationDisplayName(null, null)).toBe('New');
  });
});

describe('planAttendEvent', () => {
  test('more than one remaining entry copies a done sub-registration', () => {
    // test_registration_remaining_entries: attending with entries left
    // creates a sub-registration linked to the main one.
    expect(planAttendEvent(7n, 2)).toEqual({
      action: 'copy-sub-registration',
      mainRegistrationId: 7n,
    });
  });

  test('the last entry marks the registration done', () => {
    expect(planAttendEvent(7n, 1)).toEqual({ action: 'set-done', mainRegistrationId: null });
    expect(planAttendEvent(7n, 0)).toEqual({ action: 'set-done', mainRegistrationId: null });
  });
});

describe('planCancelLastSubRegistration', () => {
  test('a sub-registration cannot cancel its last attendance', () => {
    // The message carries the Python id list of the offending records.
    expect(
      planCancelLastSubRegistration(
        [
          { id: 1n, mainRegistrationId: null },
          { id: 3n, mainRegistrationId: 1n },
        ],
        [],
      ),
    ).toEqual({
      error:
        'You cannot cancel the last attendance of the sub-registration with id: [3]. Please try again from the original registration of this attendee.',
      cancelIds: [],
    });
  });

  test('the highest done sub-registration of each main registration is cancelled', () => {
    // test_registration_remaining_entries: cancelling the last attendance
    // restores one remaining entry.
    expect(
      planCancelLastSubRegistration(
        [
          { id: 1n, mainRegistrationId: null },
          { id: 2n, mainRegistrationId: null },
        ],
        [
          { id: 10n, mainRegistrationId: 1n, state: 'done' },
          { id: 11n, mainRegistrationId: 1n, state: 'done' },
          { id: 12n, mainRegistrationId: 1n, state: 'open' },
          { id: 13n, mainRegistrationId: 2n, state: 'cancel' },
        ],
      ),
    ).toEqual({ error: null, cancelIds: [11n] });
  });

  test('a main registration without done sub-registrations cancels nothing', () => {
    expect(planCancelLastSubRegistration([{ id: 1n, mainRegistrationId: null }], [])).toEqual({
      error: null,
      cancelIds: [],
    });
  });
});
