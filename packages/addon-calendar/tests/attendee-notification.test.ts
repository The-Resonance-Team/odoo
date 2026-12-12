import { describe, expect, test } from 'bun:test';
import type { AttendeeNotificationValues } from '@odoo/addon-calendar';
import {
  computeAttendeeDefaultRecipients,
  computeAttendeeMailTemplateDefaults,
  planAttendeeNotification,
  selectAttendeesToInvite,
} from '@odoo/addon-calendar';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_attendee.py
// (pinned 67611077d3ee), _mail_template_default_values :92-101,
// _message_add_default_recipients :103-112, _send_invitation_emails :114-121
// and _notify_attendees :123-214. Odoo cases:
// odoo-old/addons/calendar/tests/test_event_notifications.py
// (test_message_invite, test_message_invite_self,
// test_message_inactive_invite, test_message_invite_email_notif_mass_queued).

describe('computeAttendeeMailTemplateDefaults', () => {
  // _mail_template_default_values (:92-101).
  test('the attendee template values are the source dict', () => {
    expect(computeAttendeeMailTemplateDefaults()).toEqual({
      email_from: "{{ (object.event_id.user_id.email_formatted or user.email_formatted or '') }}",
      email_to: false,
      partner_to: false,
      partner_cc: false,
      lang: '{{ object.partner_id.lang }}',
      use_default_to: true,
    });
  });
});

describe('computeAttendeeDefaultRecipients', () => {
  // _message_add_default_recipients (:103-112).
  test('each attendee maps to its partner with empty email lists', () => {
    expect(
      computeAttendeeDefaultRecipients([
        { attendeeId: 1n, partnerId: 10n },
        { attendeeId: 2n, partnerId: 11n },
      ]),
    ).toEqual(
      new Map([
        [1n, { partnerId: 10n, emailToLst: [], emailCcLst: [] }],
        [2n, { partnerId: 11n, emailToLst: [], emailCcLst: [] }],
      ]),
    );
  });
});

describe('selectAttendeesToInvite', () => {
  // _send_invitation_emails (:114-121): only events starting after now.
  const now = new Date('2026-02-05T12:00:00Z');
  test('past and starting-now events are excluded', () => {
    expect(
      selectAttendeesToInvite(
        [
          { attendeeId: 1n, eventStart: new Date('2026-02-05T11:59:59Z') },
          { attendeeId: 2n, eventStart: now },
          { attendeeId: 3n, eventStart: new Date('2026-02-05T12:00:01Z') },
        ],
        now,
      ),
    ).toEqual([3n]);
  });

  test('no attendees means no invitations', () => {
    expect(selectAttendeesToInvite([], now)).toEqual([]);
  });
});

describe('planAttendeeNotification', () => {
  // _notify_attendees (:123-214).
  const attendees = [
    {
      attendeeId: 1n,
      eventId: 100n,
      partnerId: 10n,
      email: 'a@example.com',
      eventSkipSendMail: false,
    },
    {
      attendeeId: 2n,
      eventId: 100n,
      partnerId: 11n,
      email: 'b@example.com',
      eventSkipSendMail: false,
    },
  ];
  const base: AttendeeNotificationValues = {
    attendees,
    currentPartnerId: 99n,
    template: { kind: 'record' },
  };

  test('a string template is an error before the block check', () => {
    expect(
      planAttendeeNotification({
        ...base,
        blockMail: true,
        template: { kind: 'string' },
      }),
    ).toEqual({ kind: 'error', error: 'template-is-string' });
  });

  test('blocked mail or the no-mail context skips', () => {
    expect(planAttendeeNotification({ ...base, blockMail: true })).toEqual({
      kind: 'skipped',
      reason: 'blocked',
    });
    expect(planAttendeeNotification({ ...base, noMailToAttendees: true })).toEqual({
      kind: 'skipped',
      reason: 'blocked',
    });
  });

  test('no template skips', () => {
    expect(planAttendeeNotification({ ...base, template: { kind: 'none' } })).toEqual({
      kind: 'skipped',
      reason: 'no-template',
    });
  });

  test('attendees of draft events are not notified', () => {
    // test_message_inactive_invite: an archived/draft event sends nothing.
    const plan = planAttendeeNotification({
      ...base,
      attendees: [
        attendees[0],
        attendees[1],
        { ...attendees[1], attendeeId: 3n, eventId: 200n, eventSkipSendMail: true },
      ],
    });
    expect(plan.kind).toBe('planned');
    if (plan.kind === 'planned') {
      expect(plan.notifiedAttendeeIds).toEqual([1n, 2n]);
    }
  });

  test('the current user is skipped unless notify_author is set', () => {
    // test_message_invite_self: no notification for the current user.
    const current = { ...attendees[0], partnerId: 99n };
    const skipped = planAttendeeNotification({ ...base, attendees: [current] });
    expect(skipped.kind === 'planned' && skipped.mails).toEqual([]);
    const notified = planAttendeeNotification({
      ...base,
      attendees: [current],
      notifyAuthor: true,
    });
    expect(notified.kind === 'planned' && notified.mails.length).toBe(1);
  });

  test('attendees without an email are skipped', () => {
    const plan = planAttendeeNotification({
      ...base,
      attendees: [{ ...attendees[0], email: null }],
    });
    expect(plan.kind === 'planned' && plan.mails).toEqual([]);
  });

  test('the author is the event organizer, else the current user partner', () => {
    const plan = planAttendeeNotification({
      ...base,
      attendees: [attendees[0], { ...attendees[1], attendeeId: 3n, eventId: 200n }],
      organizerPartnerIdByEvent: new Map([
        [100n, 50n],
        [200n, null],
      ]),
    });
    expect(plan.kind === 'planned' && plan.mails.map((mail) => mail.authorPartnerId)).toEqual([
      50n,
      99n,
    ]);
  });

  test('the ICS file of the event is attached to its mails', () => {
    const plan = planAttendeeNotification({
      ...base,
      icsFileByEventId: new Map([[100n, 'BEGIN:VCALENDAR']]),
    });
    expect(plan.kind === 'planned' && plan.mails.map((mail) => mail.icsFile)).toEqual([
      'BEGIN:VCALENDAR',
      'BEGIN:VCALENDAR',
    ]);
  });

  test('the mail values are the message_notify parameters', () => {
    const plan = planAttendeeNotification({ ...base, notifyAuthor: true });
    expect(plan.kind === 'planned' && plan.mails[0]).toEqual({
      attendeeId: 1n,
      eventId: 100n,
      partnerId: 10n,
      authorPartnerId: 99n,
      notifyAuthor: true,
      emailLayoutXmlid: 'mail.mail_notification_light',
      icsFile: null,
    });
  });

  test('force send only happens below the limit', () => {
    // The limit counts notified attendees, not mails.
    expect(planAttendeeNotification({ ...base, forceSend: true })).toMatchObject({
      forceSendNow: true,
    });
    expect(planAttendeeNotification({ ...base, forceSend: true, forceSendLimit: 2 })).toMatchObject(
      { forceSendNow: false },
    );
    expect(planAttendeeNotification({ ...base, forceSend: true, forceSendLimit: 3 })).toMatchObject(
      { forceSendNow: true },
    );
    expect(planAttendeeNotification({ ...base, forceSendLimit: 3 })).toMatchObject({
      forceSendNow: false,
    });
    expect(planAttendeeNotification({ ...base, forceSend: true, forceSendLimit: 0 })).toMatchObject(
      { forceSendNow: false },
    );
  });

  test('the default force send limit is 100', () => {
    const many = Array.from({ length: 100 }, (_, index) => ({
      attendeeId: BigInt(index + 1),
      eventId: 100n,
      partnerId: BigInt(index + 1),
      email: `p${index}@example.com`,
      eventSkipSendMail: false,
    }));
    expect(planAttendeeNotification({ ...base, attendees: many, forceSend: true })).toMatchObject({
      forceSendNow: false,
    });
    expect(
      planAttendeeNotification({ ...base, attendees: many.slice(0, 99), forceSend: true }),
    ).toMatchObject({ forceSendNow: true });
  });

  test('completion log events are unique and in mail order', () => {
    const plan = planAttendeeNotification({
      ...base,
      completionLogMessage: 'Invitations sent',
      attendees: [attendees[1], attendees[0], { ...attendees[0], attendeeId: 3n }],
    });
    expect(plan.kind === 'planned' && plan.completionLogEventIds).toEqual([100n]);
  });

  test('no completion log events without a message', () => {
    const plan = planAttendeeNotification({ ...base });
    expect(plan.kind === 'planned' && plan.completionLogEventIds).toEqual([]);
  });

  test('duplicate attendee ids are dropped, first occurrence kept', () => {
    const plan = planAttendeeNotification({
      ...base,
      attendees: [attendees[0], { ...attendees[0], email: 'other@example.com' }],
    });
    expect(plan.kind === 'planned' && plan.notifiedAttendeeIds).toEqual([1n]);
  });
});
