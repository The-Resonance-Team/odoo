import { describe, expect, test } from 'bun:test';

import {
  buildNewAttendeeDomain,
  computeMailCountDone,
  computeMailRegistrationCreateChunks,
  planAttendeeMailChunks,
} from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_mail.py (pinned
// 67611077d3ee)
//   _execute_attendee_based           :208-280
//   _create_missing_mail_registrations :282-291
//   _refresh_mail_count_done         :293-322
// Odoo cases: odoo-old/addons/event/tests/test_event_mail_schedule.py
//   test_event_mail_schedule         :153-434 (batch 2, cron limit 10)
//   test_event_mail_schedule_on_slot :614-724 (mail slot counts)

describe('MailCountDone (_refresh_mail_count_done, :293-322)', () => {
  const scheduler = { lastRegistrationSeen: true, totalSent: 0, seatsTaken: 10 };

  test('after_sub counts the sent mails and leaves done untouched', () => {
    // test_event_mail_schedule: after 10 of 15 mails, mail_count_done is 10.
    expect(
      computeMailCountDone({
        intervalType: 'after_sub',
        scheduler: { ...scheduler, totalSent: 10 },
      }),
    ).toEqual({ mailCountDone: 10, mailDone: null, mailSlot: null });
  });

  test('a slot scheduler counts its slot and sums every mail slot', () => {
    // test_event_mail_schedule_on_slot: 4 of 5 slot registrations sent, the
    // event scheduler is at 4 and not done.
    expect(
      computeMailCountDone({
        intervalType: 'before_event',
        mailSlot: { lastRegistrationSeen: true, totalSent: 4, seatsTaken: 5 },
        scheduler,
        otherMailSlotCounts: [0],
      }),
    ).toEqual({
      mailCountDone: 4,
      mailDone: false,
      mailSlot: { mailCountDone: 4, mailDone: false },
    });
  });

  test('a full slot with another full slot completes the scheduler', () => {
    expect(
      computeMailCountDone({
        intervalType: 'before_event',
        mailSlot: { lastRegistrationSeen: true, totalSent: 5, seatsTaken: 5 },
        scheduler: { ...scheduler, seatsTaken: 7 },
        otherMailSlotCounts: [2],
      }),
    ).toEqual({
      mailCountDone: 7,
      mailDone: true,
      mailSlot: { mailCountDone: 5, mailDone: true },
    });
  });

  test('an event scheduler is done when every registration was contacted', () => {
    // test_event_mail_schedule: after_event with 16 registrations.
    expect(
      computeMailCountDone({
        intervalType: 'after_event',
        scheduler: { lastRegistrationSeen: true, totalSent: 16, seatsTaken: 16 },
      }),
    ).toEqual({ mailCountDone: 16, mailDone: true, mailSlot: null });
  });

  test('no last registration resets to zero', () => {
    expect(
      computeMailCountDone({
        intervalType: 'before_event',
        scheduler: { lastRegistrationSeen: false, totalSent: 3, seatsTaken: 10 },
      }),
    ).toEqual({ mailCountDone: 0, mailDone: false, mailSlot: null });
  });

  test('a mail slot without a last registration falls back to the scheduler', () => {
    // The elif chain of :301-312: a slot with no last registration is skipped.
    expect(
      computeMailCountDone({
        intervalType: 'before_event',
        mailSlot: { lastRegistrationSeen: false, totalSent: 4, seatsTaken: 5 },
        scheduler: { lastRegistrationSeen: true, totalSent: 6, seatsTaken: 10 },
      }),
    ).toEqual({ mailCountDone: 6, mailDone: false, mailSlot: null });
  });
});

describe('buildNewAttendeeDomain (:235-246)', () => {
  test('confirmed registrations without a scheduled mail', () => {
    expect(buildNewAttendeeDomain({ eventId: 5, schedulerMailRegistrationIds: [31, 32] })).toEqual([
      ['event_id', '=', 5],
      ['state', 'not in', ['cancel', 'draft']],
      ['mail_registration_ids', 'not in', [31, 32]],
      ['main_registration_id', '=', false],
    ]);
  });

  test('the context registrations restrict the domain', () => {
    expect(
      buildNewAttendeeDomain({
        eventId: 5,
        schedulerMailRegistrationIds: [],
        contextRegistrationIds: [7, 8],
      }),
    ).toContainEqual(['id', 'in', [7, 8]]);
    expect(
      buildNewAttendeeDomain({
        eventId: 5,
        schedulerMailRegistrationIds: [],
        contextRegistrationIds: [],
      }),
    ).not.toContainEqual(['id', 'in', []]);
  });
});

describe('computeMailRegistrationCreateChunks (:282-291)', () => {
  test('the values are batched like the recordset', () => {
    expect(
      computeMailRegistrationCreateChunks({
        schedulerId: 9,
        registrationIds: [1, 2, 3],
        batchSize: 2,
      }),
    ).toEqual([
      [
        { registrationId: 1, schedulerId: 9 },
        { registrationId: 2, schedulerId: 9 },
      ],
      [{ registrationId: 3, schedulerId: 9 }],
    ]);
  });
});

describe('planAttendeeMailChunks (:261-280)', () => {
  const rows = Array.from({ length: 10 }, (_, index) => ({
    id: index + 1,
    registrationState: 'open',
  }));

  test('ten mails in batches of two make five executions', () => {
    // test_event_mail_schedule: 5 calls with batch 2 until 10 registrations.
    const plan = planAttendeeMailChunks(rows, 10, 2);
    expect(plan.reschedule).toBe(false);
    expect(plan.chunks).toHaveLength(5);
    expect(plan.chunks[0]).toEqual({ validIds: [1, 2], invalidIds: [] });
  });

  test('more than the cron limit reschedules and keeps the first ones', () => {
    const plan = planAttendeeMailChunks([...rows, { id: 11, registrationState: 'open' }], 10, 2);
    expect(plan.reschedule).toBe(true);
    expect(plan.chunks.flatMap((chunk) => chunk.validIds)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  test('draft and cancelled registrations are split out to be unlinked', () => {
    // Derived from :268-270.
    const plan = planAttendeeMailChunks(
      [
        { id: 1, registrationState: 'open' },
        { id: 2, registrationState: 'draft' },
        { id: 3, registrationState: 'cancel' },
        { id: 4, registrationState: 'done' },
      ],
      10,
      4,
    );
    expect(plan.chunks[0]).toEqual({ validIds: [1, 4], invalidIds: [2, 3] });
  });
});
