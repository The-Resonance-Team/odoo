import { describe, expect, test } from 'bun:test';

import type { AttendeeCommandsInput } from '../index';
import { planAttendeeCommands, planReminderCommands, selectReminderOverrides } from '../index';

// Odoo 20 source: odoo-old/addons/google_calendar/models/calendar_event.py
//   _odoo_attendee_commands :255-294, _odoo_reminders_commands :296-346.
// Cases replayed from test_attendee_state (test_sync_google2odoo.py:1458),
// test_partner_order (:2028) and test_new_google_notifications (:1344).

function attendeeInput(overrides: Partial<AttendeeCommandsInput> = {}): AttendeeCommandsInput {
  return {
    googleAttendees: [],
    existingAttendees: [],
    partners: [],
    currentUserPartnerId: 1,
    currentUserEmail: 'me@example.com',
    ...overrides,
  };
}

describe('planAttendeeCommands', () => {
  // _odoo_attendee_commands :255-294.
  test('an existing attendee is updated with the Google response state', () => {
    const plan = planAttendeeCommands(
      attendeeInput({
        googleAttendees: [
          {
            email: 'a@example.com',
            emailNormalized: 'a@example.com',
            responseStatus: 'declined',
            self: false,
            displayName: null,
          },
        ],
        existingAttendees: [
          { id: 4, email: 'a@example.com', emailNormalized: 'a@example.com', partnerId: 8 },
        ],
      }),
    );
    expect(plan.attendeeCommands).toEqual([{ op: 'update', attendeeId: 4, state: 'declined' }]);
    expect(plan.partnerCommands).toEqual([]);
  });

  test('a known partner gets a new attendee and a partner link', () => {
    const plan = planAttendeeCommands(
      attendeeInput({
        googleAttendees: [
          {
            email: 'b@example.com',
            emailNormalized: 'b@example.com',
            responseStatus: 'needsAction',
            self: false,
            displayName: null,
          },
        ],
        partners: [
          { id: 9, name: 'Bee', email: 'b@example.com', emailNormalized: 'b@example.com' },
        ],
      }),
    );
    expect(plan.attendeeCommands).toEqual([{ op: 'create', state: 'needsAction', partnerId: 9 }]);
    expect(plan.partnerCommands).toEqual([{ op: 'link', partnerId: 9 }]);
  });

  test('the self attendee uses the current user partner', () => {
    const plan = planAttendeeCommands(
      attendeeInput({
        googleAttendees: [
          {
            email: 'me@example.com',
            emailNormalized: 'me@example.com',
            responseStatus: 'accepted',
            self: true,
            displayName: null,
          },
        ],
      }),
    );
    expect(plan.attendeeCommands).toEqual([{ op: 'create', state: 'accepted', partnerId: 1 }]);
  });

  test('a display name fills an empty partner name only', () => {
    const plan = planAttendeeCommands(
      attendeeInput({
        googleAttendees: [
          {
            email: 'b@example.com',
            emailNormalized: 'b@example.com',
            responseStatus: null,
            self: false,
            displayName: 'B',
          },
          {
            email: 'c@example.com',
            emailNormalized: 'c@example.com',
            responseStatus: null,
            self: false,
            displayName: 'C',
          },
        ],
        partners: [
          { id: 9, name: null, email: 'b@example.com', emailNormalized: 'b@example.com' },
          {
            id: 10,
            name: 'Already named',
            email: 'c@example.com',
            emailNormalized: 'c@example.com',
          },
        ],
      }),
    );
    expect(plan.partnerNameUpdates).toEqual([{ partnerId: 9, name: 'B' }]);
  });

  test('an unknown attendee is skipped', () => {
    const plan = planAttendeeCommands(
      attendeeInput({
        googleAttendees: [
          {
            email: 'x@example.com',
            emailNormalized: 'x@example.com',
            responseStatus: 'accepted',
            self: false,
            displayName: null,
          },
        ],
      }),
    );
    expect(plan.attendeeCommands).toEqual([]);
    expect(plan.partnerCommands).toEqual([]);
  });

  test('a removed attendee is unlinked with its partner, except the current user', () => {
    const plan = planAttendeeCommands(
      attendeeInput({
        existingAttendees: [
          { id: 4, email: 'old@example.com', emailNormalized: 'old@example.com', partnerId: 8 },
          { id: 5, email: 'me@example.com', emailNormalized: 'me@example.com', partnerId: 1 },
        ],
      }),
    );
    expect(plan.attendeeCommands).toEqual([{ op: 'unlink', attendeeId: 4 }]);
    expect(plan.partnerCommands).toEqual([{ op: 'unlink', partnerId: 8 }]);
  });

  test('the raw-email match quirk is preserved', () => {
    // Odoo compares the raw Google email with normalized map keys: an
    // uppercase address does not match an existing lowercase attendee.
    const plan = planAttendeeCommands(
      attendeeInput({
        googleAttendees: [
          {
            email: 'A@Example.com',
            emailNormalized: 'a@example.com',
            responseStatus: 'accepted',
            self: false,
            displayName: null,
          },
        ],
        existingAttendees: [
          { id: 4, email: 'a@example.com', emailNormalized: 'a@example.com', partnerId: 8 },
        ],
        partners: [{ id: 8, name: 'A', email: 'a@example.com', emailNormalized: 'a@example.com' }],
      }),
    );
    // The existing attendee normalized email is not in the raw Google list,
    // so it is unlinked after the duplicate creation.
    expect(plan.attendeeCommands).toEqual([
      { op: 'create', state: 'accepted', partnerId: 8 },
      { op: 'unlink', attendeeId: 4 },
    ]);
  });
});

describe('selectReminderOverrides', () => {
  // _odoo_values :190-200.
  test('explicit overrides win, empty ones fall back to the defaults', () => {
    const overrides = [{ method: 'email', minutes: 10 }];
    const defaults = [{ method: 'popup', minutes: 30 }];
    expect(selectReminderOverrides({ overrides }, defaults)).toEqual(overrides);
    expect(selectReminderOverrides({ overrides: [], useDefault: true }, defaults)).toEqual(
      defaults,
    );
    expect(selectReminderOverrides({ useDefault: true }, defaults)).toEqual(defaults);
    expect(selectReminderOverrides({ useDefault: false }, defaults)).toEqual([]);
    expect(selectReminderOverrides(null, defaults)).toEqual([]);
  });
});

describe('planReminderCommands', () => {
  // _odoo_reminders_commands :296-346.
  test('an existing alarm is linked', () => {
    expect(
      planReminderCommands(
        [{ method: 'email', minutes: 10 }],
        [{ id: 3, alarmType: 'email', durationMinutes: 10 }],
      ),
    ).toEqual([{ existingAlarmId: 3, createValues: null }]);
  });
  test('a missing alarm is created in the largest unit with a Python-formatted name', () => {
    expect(planReminderCommands([{ method: 'email', minutes: 10 }], [])).toEqual([
      {
        existingAlarmId: null,
        createValues: {
          duration: 10,
          interval: 'minutes',
          name: 'Email - 10 Minutes',
          alarmType: 'email',
        },
      },
    ]);
    expect(
      planReminderCommands([{ method: 'notification', minutes: 60 }], [])[0]!.createValues,
    ).toEqual({
      duration: 1,
      interval: 'hours',
      name: 'Notification - 1.0 Hours',
      alarmType: 'notification',
    });
    expect(planReminderCommands([{ method: 'email', minutes: 1440 }], [])[0]!.createValues).toEqual(
      {
        duration: 1,
        interval: 'days',
        name: 'Email - 1.0 Days',
        alarmType: 'email',
      },
    );
    // 90 minutes is not divisible by 60, so it stays in minutes.
    expect(
      planReminderCommands([{ method: 'notification', minutes: 90 }], [])[0]!.createValues,
    ).toEqual({
      duration: 90,
      interval: 'minutes',
      name: 'Notification - 90 Minutes',
      alarmType: 'notification',
    });
  });
  test('zero minutes pick days, a missing method is a notification', () => {
    expect(planReminderCommands([{ method: null, minutes: null }], [])[0]!.createValues).toEqual({
      duration: 0,
      interval: 'days',
      name: 'Notification - 0.0 Days',
      alarmType: 'notification',
    });
  });
  test('translated labels are inputs', () => {
    expect(
      planReminderCommands([{ method: 'email', minutes: 5 }], [], { email: 'Courriel' })[0]!
        .createValues?.name,
    ).toBe('Courriel - 5 Minutes');
  });
});
