import { describe, expect, test } from 'bun:test';

import type { MailSlotRow } from '../mail';
import {
  buildEventBasedRegistrationDomain,
  planEventBasedExecution,
  planSlotBasedExecution,
} from '../mail';

// Odoo 20 source: odoo-old/addons/event/models/event_mail.py (pinned
// 67611077d3ee)
//   _execute_event_based :127-172
//   _execute_slot_based  :185-206
// Odoo cases: odoo-old/addons/event/tests/test_event_mail_schedule.py
//   test_event_mail_schedule          :153-434 (batch 2, cron limit 10)
//   test_event_mail_schedule_on_slot  :614-724

const dt = (iso: string): Date => new Date(iso);

describe('buildEventBasedRegistrationDomain (:144-151)', () => {
  test('an event scheduler contacts confirmed registrations', () => {
    expect(buildEventBasedRegistrationDomain({ eventId: 5 })).toEqual([
      ['event_id', '=', 5],
      ['state', 'not in', ['draft', 'cancel']],
    ]);
  });

  test('a slot scheduler restricts to its slot and the last registration', () => {
    expect(
      buildEventBasedRegistrationDomain({
        eventId: 5,
        eventSlotId: 9,
        schedulerLastRegistrationId: 42,
      }),
    ).toEqual([
      ['event_id', '=', 5],
      ['state', 'not in', ['draft', 'cancel']],
      ['event_slot_id', '=', 9],
      ['id', '>', 42],
    ]);
  });
});

describe('planEventBasedExecution (:152-172)', () => {
  test('no registration marks the scheduler done (:154-157)', () => {
    expect(planEventBasedExecution({ registrationIds: [], cronLimit: 10, batchSize: 2 })).toEqual({
      done: true,
      reschedule: false,
      chunks: [],
      lastRegistrationId: null,
    });
  });

  test('registrations are batched and the last one is tracked (:164-166)', () => {
    // test_event_mail_schedule:153-434 executes 10 registrations in 5 calls of
    // batch 2, then the remaining 5 in 3 calls.
    const plan = planEventBasedExecution({
      registrationIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      cronLimit: 10,
      batchSize: 2,
    });
    expect(plan.reschedule).toBe(false);
    expect(plan.chunks).toEqual([
      [1, 2],
      [3, 4],
      [5, 6],
      [7, 8],
      [9, 10],
    ]);
    expect(plan.lastRegistrationId).toBe(10);
    expect(
      planEventBasedExecution({
        registrationIds: [11, 12, 13, 14, 15],
        cronLimit: 10,
        batchSize: 2,
      }).chunks,
    ).toEqual([[11, 12], [13, 14], [15]]);
  });

  test('more than the cron limit reschedules the cron (:159-162)', () => {
    const plan = planEventBasedExecution({
      registrationIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      cronLimit: 10,
      batchSize: 2,
    });
    expect(plan.reschedule).toBe(true);
    expect(plan.chunks.flat()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  test('the last batch is shorter (:164)', () => {
    expect(
      planEventBasedExecution({ registrationIds: [1, 2, 3, 4], cronLimit: 10, batchSize: 3 })
        .chunks,
    ).toEqual([[1, 2, 3], [4]]);
  });
});

describe('planSlotBasedExecution (_execute_slot_based, :185-206)', () => {
  // test_event_mail_schedule_on_slot: slots 2021-03-23 08-18 and 2021-03-24
  // 08-18 Brussels become 07:00-17:00 UTC; the before_event scheduler is one
  // day ahead, so mail slots are due 2021-03-22 07:00 and 2021-03-23 07:00.
  const slot = (values: Partial<MailSlotRow>): MailSlotRow => ({
    id: 11,
    eventSlotId: 1,
    mailDone: false,
    scheduledDate: dt('2021-03-22T07:00:00Z'),
    eventSlotEndDatetime: dt('2021-03-23T17:00:00Z'),
    ...values,
  });
  const mailSlots = [
    slot({}),
    slot({
      id: 12,
      eventSlotId: 2,
      scheduledDate: dt('2021-03-23T07:00:00Z'),
      eventSlotEndDatetime: dt('2021-03-24T17:00:00Z'),
    }),
  ];

  test('missing mail slots are created for every event slot (:190-196)', () => {
    expect(
      planSlotBasedExecution({
        eventSlotIds: [1, 2],
        mailSlots: [],
        intervalType: 'before_event',
        now: dt('2021-03-22T06:00:00Z'),
      }),
    ).toEqual({ missingSlotIds: [1, 2], runMailSlotIds: [] });
    expect(
      planSlotBasedExecution({
        eventSlotIds: [1, 2],
        mailSlots,
        intervalType: 'before_event',
        now: dt('2021-03-22T06:00:00Z'),
      }).missingSlotIds,
    ).toEqual([]);
  });

  test('a mail slot runs once due and skips when done (:198-206)', () => {
    expect(
      planSlotBasedExecution({
        eventSlotIds: [1, 2],
        mailSlots,
        intervalType: 'before_event',
        now: dt('2021-03-22T06:59:59Z'),
      }).runMailSlotIds,
    ).toEqual([]);
    expect(
      planSlotBasedExecution({
        eventSlotIds: [1, 2],
        mailSlots,
        intervalType: 'before_event',
        now: dt('2021-03-22T07:00:00Z'),
      }).runMailSlotIds,
    ).toEqual([11]);
    expect(
      planSlotBasedExecution({
        eventSlotIds: [1, 2],
        mailSlots: [slot({ mailDone: true }), mailSlots[1]!],
        intervalType: 'before_event',
        now: dt('2021-03-23T07:00:00Z'),
      }).runMailSlotIds,
    ).toEqual([12]);
  });

  test('a start-based mail slot does not run once its slot is over (:205)', () => {
    expect(
      planSlotBasedExecution({
        eventSlotIds: [1, 2],
        mailSlots,
        intervalType: 'before_event',
        now: dt('2021-03-24T18:00:00Z'),
      }).runMailSlotIds,
    ).toEqual([]);
    // End-based triggers have no such guard.
    expect(
      planSlotBasedExecution({
        eventSlotIds: [1, 2],
        mailSlots: [slot({}), mailSlots[1]!],
        intervalType: 'after_event',
        now: dt('2021-03-24T18:00:00Z'),
      }).runMailSlotIds,
    ).toEqual([11, 12]);
  });
});
