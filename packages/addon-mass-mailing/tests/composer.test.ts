import { describe, expect, test } from 'bun:test';

import {
  computeInvalidEmailState,
  incorrectAddressesMessage,
  isMassMailing,
  parseTestRecipients,
  partitionCanceledMailValues,
  prepareMailingValues,
  prepareTraceValues,
  shouldGenerateMailNotifications,
  testMailingSubject,
} from '../index';

describe('_is_mass_mailing (mail_compose_message.py:157-159)', () => {
  test('needs mass_mail mode, a mailing and a thread model', () => {
    expect(
      isMassMailing({ compositionMode: 'mass_mail', massMailingId: 1, modelIsThread: true }),
    ).toBe(true);
    expect(
      isMassMailing({ compositionMode: 'comment', massMailingId: 1, modelIsThread: true }),
    ).toBe(false);
    expect(
      isMassMailing({ compositionMode: 'mass_mail', massMailingId: false, modelIsThread: true }),
    ).toBe(false);
    expect(
      isMassMailing({ compositionMode: 'mass_mail', massMailingId: 1, modelIsThread: false }),
    ).toBe(false);
  });

  test('invalid emails are cancelled and no notifications are made (mail_compose_message.py:29-39)', () => {
    expect(computeInvalidEmailState(true, 'exception')).toBe('cancel');
    expect(computeInvalidEmailState(false, 'exception')).toBe('exception');
    expect(shouldGenerateMailNotifications(false)).toBe(true);
    expect(shouldGenerateMailNotifications(true)).toBe(false);
  });
});

describe('_prepare_mailing_values (mail_compose_message.py:123-136)', () => {
  const base = {
    attachmentIds: [3, 4],
    body: '<p>x</p>',
    campaignId: null,
    model: 'res.partner',
    mailingModelId: 7,
    resDomain: false as false,
    resIds: [1, 2],
    replyTo: 'r@x.com',
    replyToMode: 'new',
    subject: 'S',
    useExclusionList: true,
    now: new Date(Date.UTC(2026, 0, 1)),
  };

  test('a missing domain is built from the res ids', () => {
    const values = prepareMailingValues(base);
    expect(values.mailing_domain).toBe("[('id', 'in', [1, 2])]");
    expect(values.attachment_ids).toEqual([6, 0, [3, 4]]);
    expect(values.reply_to).toBe('r@x.com');
    expect(values.campaign_id).toBe(false);
    expect(values.state).toBe('done');
  });

  test('an explicit domain wins and update mode clears the reply-to', () => {
    const values = prepareMailingValues({
      ...base,
      resDomain: "[('email', '!=', false)]",
      replyToMode: 'update',
    });
    expect(values.mailing_domain).toBe("[('email', '!=', false)]");
    expect(values.reply_to).toBe(false);
  });
});

describe('_prepare_mail_values_mailing_traces (mail_compose_message.py:96-121)', () => {
  const base = {
    resId: 2,
    mailValues: { messageId: '<m@x>', state: 'outgoing' },
    mailToNormalized: ['a@x.com'],
    mailTo: ['A <a@x.com>'],
    massMailingId: 3,
    model: 'res.partner',
  };

  test('the first normalized email is used', () => {
    expect(prepareTraceValues(base)).toEqual({
      email: 'a@x.com',
      mass_mailing_id: 3,
      message_id: '<m@x>',
      model: 'res.partner',
      res_id: 2,
    });
  });

  test('raw email when nothing normalizes, plus still-born states', () => {
    expect(
      prepareTraceValues({
        ...base,
        mailToNormalized: [],
        mailValues: { messageId: '<m@x>', state: 'cancel', failureType: 'mail_bl' },
      }),
    ).toEqual({
      email: 'A <a@x.com>',
      mass_mailing_id: 3,
      message_id: '<m@x>',
      model: 'res.partner',
      res_id: 2,
      trace_status: 'cancel',
      failure_type: 'mail_bl',
    });
    expect(
      prepareTraceValues({
        ...base,
        mailValues: { messageId: '<m@x>', state: 'exception' },
      }).trace_status,
    ).toBe('error');
  });
});

describe('_manage_mail_values (mail_compose_message.py:138-155)', () => {
  test('cancelled mails with one create trace command become traces and disappear', () => {
    const entries = new Map<number, { state?: string; mailingTraceIds?: unknown[] }>([
      [
        1,
        {
          state: 'cancel',
          mailingTraceIds: [
            [
              0,
              0,
              {
                email: 'a@x.com',
                mass_mailing_id: 3,
                message_id: '<m@x>',
                model: 'res.partner',
                res_id: 1,
              },
            ],
          ],
        },
      ],
      [2, { state: 'cancel', mailingTraceIds: [[4, 1]] }],
      [3, { state: 'outgoing' }],
    ]);
    const result = partitionCanceledMailValues(entries);
    expect(result.tracesToCreate).toEqual([
      {
        email: 'a@x.com',
        mass_mailing_id: 3,
        message_id: '<m@x>',
        model: 'res.partner',
        res_id: 1,
      },
    ]);
    expect([...result.remaining.keys()]).toEqual([2, 3]);
  });
});

describe('test mailing helpers (mailing_mailing_test.py:124-158)', () => {
  test('subject is prefixed', () => {
    expect(testMailingSubject('News')).toBe('[TEST] News');
  });

  test('recipients split into valid emails and invalid candidates', () => {
    expect(
      parseTestRecipients([
        '"Bob" <bob@x.com>',
        'invalid',
        'not an email <bad>',
        'a@b.com, c@d.com',
      ]),
    ).toEqual({
      validEmails: ['bob@x.com', 'a@b.com', 'c@d.com'],
      invalidCandidates: ['invalid', 'bad'],
    });
  });

  test('the incorrect addresses message', () => {
    expect(incorrectAddressesMessage(['a', 'b'])).toBe('Mailing addresses incorrect: a, b');
  });
});
