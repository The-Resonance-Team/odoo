// Ports of mail.group.message construction and counts. Sources:
// mail_group_message.py:59-113 and mail_group.py:54-56, 88-137, 280-369.
import { describe, expect, test } from 'bun:test';

import {
  checkGroupMessageLink,
  computeEmailFromNormalized,
  groupMessageCounts,
  MAIL_GROUP_MESSAGE_COUNT_FIELDS,
  moderationDecision,
  planMailMessageCreate,
} from '../index';

describe('_compute_email_from_normalized (mail_group_message.py:59-62)', () => {
  test('the normalized sender', () => {
    expect(computeEmailFromNormalized('"Bob" <bob@test.com>')).toBe('bob@test.com');
    expect(computeEmailFromNormalized('Alice')).toBe(false);
  });
});

describe('_constrains_mail_message_id (mail_group_message.py:78-87)', () => {
  test('the message must belong to a mail group record', () => {
    expect(checkGroupMessageLink({ model: 'mail.thread', resId: 1, groupId: 1 })).toBe(
      'Group message can only be linked to mail group. Current model is mail.thread.',
    );
    expect(checkGroupMessageLink({ model: 'mail.group', resId: 2, groupId: 1 })).toBe(
      'The record of the message should be the group.',
    );
    expect(checkGroupMessageLink({ model: 'mail.group', resId: 1, groupId: 1 })).toBeNull();
  });
});

describe('create (mail_group_message.py:89-103)', () => {
  const mailMessageFields = ['subject', 'email_from', 'body', 'attachment_ids', 'message_id'];
  const threadValidFields = ['subject', 'email_from', 'body', 'attachment_ids'];

  test('without a mail message the shared values move to the message plan', () => {
    expect(
      planMailMessageCreate({
        values: {
          mail_group_id: 1,
          subject: 'Hi',
          email_from: 'a@test.com',
          body: '<p>b</p>',
          attachment_ids: [],
          unknown: 'keep',
        },
        groupId: 1,
        mailMessageFields,
        threadValidFields,
      }),
    ).toEqual({
      createsMessage: true,
      messageValues: {
        subject: 'Hi',
        email_from: 'a@test.com',
        body: '<p>b</p>',
        attachment_ids: [],
        model: 'mail.group',
        res_id: 1,
      },
      remainingValues: { mail_group_id: 1, unknown: 'keep' },
    });
  });

  test('an existing mail message is left alone', () => {
    const values = { mail_group_id: 1, mail_message_id: 9, subject: 'Hi' };
    expect(
      planMailMessageCreate({ values, groupId: 1, mailMessageFields, threadValidFields }),
    ).toEqual({ createsMessage: false, messageValues: {}, remainingValues: values });
  });
});

describe('the moderation branch of message_post (mail_group.py:280-369)', () => {
  test('an unmoderated group accepts and notifies members', () => {
    expect(moderationDecision({ moderation: false })).toEqual({
      moderationStatus: 'accepted',
      action: 'notifyMembers',
    });
  });

  test('a moderated group stays pending without rule or notification', () => {
    expect(moderationDecision({ moderation: true })).toEqual({
      moderationStatus: 'pending_moderation',
      action: 'none',
    });
  });

  test('an allow rule accepts, a ban rule rejects', () => {
    expect(moderationDecision({ moderation: true, ruleStatus: 'allow' })).toEqual({
      moderationStatus: 'pending_moderation',
      action: 'accept',
    });
    expect(moderationDecision({ moderation: true, ruleStatus: 'ban' })).toEqual({
      moderationStatus: 'pending_moderation',
      action: 'reject',
    });
  });

  test('the author is notified when asked', () => {
    expect(moderationDecision({ moderation: true, moderationNotify: true })).toEqual({
      moderationStatus: 'pending_moderation',
      action: 'notifyAuthor',
    });
  });
});

describe('message counters (mail_group.py:54-56, 88-137)', () => {
  test('the three computed fields', () => {
    expect(MAIL_GROUP_MESSAGE_COUNT_FIELDS).toEqual([
      'mail_group_message_count',
      'mail_group_message_moderation_count',
      'mail_group_message_last_month_count',
    ]);
  });

  test('counts per group, last month accepted only', () => {
    const rows = [
      { groupId: 1, moderationStatus: 'accepted' as const, createDate: '2026-12-20 10:00:00' },
      { groupId: 1, moderationStatus: 'accepted' as const, createDate: '2026-01-01 10:00:00' },
      {
        groupId: 1,
        moderationStatus: 'pending_moderation' as const,
        createDate: '2026-12-21 10:00:00',
      },
      { groupId: 1, moderationStatus: 'rejected' as const, createDate: '2026-12-22 10:00:00' },
      { groupId: 2, moderationStatus: 'accepted' as const, createDate: '2026-12-01 10:00:00' },
    ];
    expect(groupMessageCounts(rows, '2026-11-23 00:00:00')).toEqual([
      { groupId: 1, messageCount: 4, moderationCount: 1, lastMonthCount: 1 },
      { groupId: 2, messageCount: 1, moderationCount: 0, lastMonthCount: 1 },
    ]);
  });
});
