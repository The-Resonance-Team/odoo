import { describe, expect, test } from 'bun:test';

import type { WarnErrorInput } from '../mail';
import { planWarnError } from '../mail';

// Odoo 20 source: odoo-old/addons/event/models/event_mail.py (pinned
// 67611077d3ee)
//   _warn_error :397-455
// Odoo cases: odoo-old/addons/event/tests/test_event_mail_schedule.py
//   test_event_mail_schedule_fail_global_composer         :436-499
//   test_event_mail_schedule_fail_global_composer_message :501-542

const dt = (iso: string): Date => new Date(iso);

function input(values: Partial<WarnErrorInput> = {}): WarnErrorInput {
  return {
    lastErrorDatetime: null,
    now: dt('2021-03-23T14:30:15Z'),
    intervalType: 'before_event',
    scheduledDate: dt('2021-03-21T08:00:00Z'),
    eventName: 'TestEventMail',
    template: {
      model: 'mail.template',
      id: 42,
      displayName: 'Event: Registration Reminder TEST',
      writeUidPartner: { id: 12, active: true },
    },
    organizer: { id: 10, active: true },
    userPartner: { id: 11, active: true },
    baseUrl: 'http://localhost:8069',
    cause: { kind: 'other', message: 'Some error' },
    ...values,
  };
}

describe('planWarnError (_warn_error, :397-455)', () => {
  test('the body, recipients and datetime of a failed composer', () => {
    // test_event_mail_schedule_fail_global_composer: the exact chatter body.
    expect(planWarnError(input())).toEqual({
      body:
        '<p>Communication for TestEventMail scheduled on 2021-03-21 08:00:00 failed. ' +
        'This may be linked to template <a href="http://localhost:8069/odoo/mail.template/42">' +
        'Event: Registration Reminder TEST (42)</a>.<br /><br />It failed with error Some error.</p>',
      partnerIds: [10, 11, 12],
      errorDatetime: dt('2021-03-23T14:30:15Z'),
    });
  });

  test('recipients are deduplicated and inactive partners are dropped', () => {
    // event.organizer_id | event.user_id.partner_id | template.write_uid.partner_id,
    // filtered active (:446-448).
    const plan = planWarnError(
      input({
        organizer: { id: 10, active: true },
        userPartner: { id: 12, active: true },
        template: {
          model: 'mail.template',
          id: 42,
          displayName: 'T',
          writeUidPartner: { id: 12, active: true },
        },
      }),
    );
    expect(plan?.partnerIds).toEqual([10, 12]);
    expect(
      planWarnError(
        input({
          organizer: { id: 10, active: false },
          userPartner: null,
          template: { ...input().template, writeUidPartner: null },
        }),
      )?.partnerIds,
    ).toEqual([]);
  });

  test('an error less than an hour old is not logged again (:399-400)', () => {
    expect(planWarnError(input({ lastErrorDatetime: dt('2021-03-23T13:30:16Z') }))).toBeNull();
    expect(planWarnError(input({ lastErrorDatetime: dt('2021-03-23T13:30:15Z') }))).toBeNull();
    expect(planWarnError(input({ lastErrorDatetime: dt('2021-03-23T13:30:14Z') }))).not.toBeNull();
  });

  test('after_sub is scheduled on now (:403-404)', () => {
    expect(
      planWarnError(input({ intervalType: 'after_sub', scheduledDate: null }))?.body,
    ).toStartWith('<p>Communication for TestEventMail scheduled on 2021-03-23 14:30:15 failed.');
  });

  test('a missing scheduled date prints False like Python (:410)', () => {
    expect(planWarnError(input({ scheduledDate: null }))?.body).toStartWith(
      '<p>Communication for TestEventMail scheduled on False failed.',
    );
  });

  test('a qweb attribute error names the dynamic placeholder', () => {
    // test_event_mail_schedule_fail_global_composer_message: the message is
    // the AttributeError; markupsafe escapes its quotes (the Odoo assertion
    // sees the sanitized body, where the entities are literal again).
    const plan = planWarnError(
      input({
        cause: {
          kind: 'qweb-attribute-error',
          error: "'event.registration' object has no attribute 'evnetypo_id'",
        },
      }),
    );
    expect(plan?.body).toBe(
      '<p>Communication for TestEventMail scheduled on 2021-03-21 08:00:00 failed. ' +
        'This is due to an error in template <a href="http://localhost:8069/odoo/mail.template/42">' +
        'Event: Registration Reminder TEST (42)</a>.' +
        '<br /><br />There is an issue with dynamic placeholder. Actual error received is: ' +
        '<br/>&#39;event.registration&#39; object has no attribute &#39;evnetypo_id&#39;.</p>',
    );
  });

  test('a generic qweb error shows the qweb message', () => {
    expect(
      planWarnError(input({ cause: { kind: 'qweb-error', qweb: 'bad <t t-out="x"/>' } }))?.body,
    ).toContain('Rendering of template failed with error: <br/>bad &lt;t t-out=&#34;x&#34;/&gt;.');
  });
});
