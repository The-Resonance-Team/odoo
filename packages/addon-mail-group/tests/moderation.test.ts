// Ports of the moderation behavior. Sources: mail_group_message.py:47-250,
// mail_group_moderation.py:13-37 and wizard/mail_group_message_reject.py.
// The rule plan follows Odoo's test_moderation_rule_api
// (tests/test_mail_group_moderation.py:45-108).
import { describe, expect, test } from 'bun:test';

import {
  assertModerable,
  computeAuthorModeration,
  isHtmlEmpty,
  moderationWriteValues,
  normalizeModerationEmail,
  pendingSameAuthorSameGroup,
  planModerationRules,
  planRejectWizardAction,
  rejectEmailRecipients,
  rejectWizardSendEmail,
  rejectWizardSubject,
} from '../index';

describe('mail.group.moderation email normalization (mail_group_moderation.py:24-37)', () => {
  test('create and write normalize the address', () => {
    expect(normalizeModerationEmail('"Bob" <bob@test.com>')).toEqual({ email: 'bob@test.com' });
    expect(normalizeModerationEmail('"Alice" <alice@test.com>')).toEqual({
      email: 'alice@test.com',
    });
  });

  test('an invalid address keeps Odoo message', () => {
    expect(normalizeModerationEmail('Alice')).toEqual({
      error: 'Invalid email address “Alice”',
    });
  });
});

describe('_compute_author_moderation (mail_group_message.py:64-76)', () => {
  test('the rule status of the message author and group, false without rule', () => {
    const messages = [
      { groupId: 1, emailFromNormalized: 'std@test.com' },
      { groupId: 2, emailFromNormalized: 'xss@test.com' },
      { groupId: 1, emailFromNormalized: 'bob@test.com' },
    ];
    const rules = [
      { groupId: 1, email: 'std@test.com', status: 'allow' as const },
      { groupId: 1, email: 'xss@test.com', status: 'ban' as const },
    ];
    expect(computeAuthorModeration(messages, rules)).toEqual(['allow', false, false]);
  });
});

describe('_get_pending_same_author_same_group (mail_group_message.py:167-177)', () => {
  test('only pending messages of the same author and group', () => {
    const source = [
      {
        id: 1,
        groupId: 1,
        emailFromNormalized: 'bob@test.com',
        moderationStatus: 'pending_moderation' as const,
      },
      {
        id: 2,
        groupId: 1,
        emailFromNormalized: 'bob@test.com',
        moderationStatus: 'accepted' as const,
      },
    ];
    const candidates = [
      {
        id: 1,
        groupId: 1,
        emailFromNormalized: 'bob@test.com',
        moderationStatus: 'pending_moderation' as const,
      },
      {
        id: 3,
        groupId: 1,
        emailFromNormalized: 'bob@test.com',
        moderationStatus: 'pending_moderation' as const,
      },
      {
        id: 4,
        groupId: 2,
        emailFromNormalized: 'bob@test.com',
        moderationStatus: 'pending_moderation' as const,
      },
      {
        id: 5,
        groupId: 1,
        emailFromNormalized: 'alice@test.com',
        moderationStatus: 'pending_moderation' as const,
      },
    ];
    expect(pendingSameAuthorSameGroup(source, candidates).map((message) => message.id)).toEqual([
      1, 3,
    ]);
  });
});

describe('_create_moderation_rule (mail_group_message.py:179-214; test_moderation_rule_api)', () => {
  const existing = [
    { id: 1, groupId: 1, email: 'std@test.com', status: 'allow' as const },
    { id: 2, groupId: 1, email: 'xss@test.com', status: 'ban' as const },
    { id: 3, groupId: 2, email: 'xss@test.com', status: 'ban' as const },
    { id: 4, groupId: 1, email: 'banned_member@test.com', status: 'ban' as const },
  ];
  const messages = [
    { groupId: 1, emailFrom: '"Boum" <sTd@teST.com>' },
    { groupId: 1, emailFrom: '"xSs" <xss@teST.com>' },
    { groupId: 1, emailFrom: '"Bob" <bob@teST.com>' },
  ];

  test('updates the matching rules and creates the missing one', () => {
    expect(planModerationRules(messages, existing, 'allow')).toEqual({
      status: 'allow',
      updates: [
        { id: 1, status: 'allow' },
        { id: 2, status: 'allow' },
      ],
      creates: [{ email: 'bob@test.com', groupId: 1, status: 'allow' }],
    });
  });

  test('a rule of another group is not changed', () => {
    const result = planModerationRules(messages, existing, 'allow');
    if ('error' in result) throw new Error(result.error);
    expect(result.updates.map((update) => update.id)).not.toContain(3);
  });

  test('the same email and group is created once', () => {
    expect(
      planModerationRules(
        [
          { groupId: 1, emailFrom: 'bob@test.com' },
          { groupId: 1, emailFrom: '"Bob" <BOB@test.com>' },
        ],
        [],
        'ban',
      ),
    ).toEqual({
      status: 'ban',
      updates: [],
      creates: [{ email: 'bob@test.com', groupId: 1, status: 'ban' }],
    });
  });

  test('Odoo suppresses a create when the email already matched in another group', () => {
    const result = planModerationRules(
      [
        { groupId: 1, emailFrom: 'xss@test.com' },
        { groupId: 2, emailFrom: 'xss@test.com' },
      ],
      [{ id: 3, groupId: 1, email: 'xss@test.com', status: 'ban' }],
      'allow',
    );
    expect(result).toEqual({
      status: 'allow',
      updates: [{ id: 3, status: 'allow' }],
      creates: [],
    });
  });

  test('an unknown status and an invalid email are errors', () => {
    expect(planModerationRules(messages, existing, 'bouh')).toEqual({
      error: 'Wrong status (bouh)',
    });
    expect(planModerationRules([{ groupId: 1, emailFrom: 'Alice' }], existing, 'allow')).toEqual({
      error: 'The email "Alice" is not valid.',
    });
  });
});

describe('_assert_moderable (mail_group_message.py:216-231)', () => {
  test('pending messages pass', () => {
    expect(assertModerable([{ moderationStatus: 'pending_moderation' }])).toBeNull();
  });

  test('one message has the single message', () => {
    expect(assertModerable([{ moderationStatus: 'accepted', subject: 'A' }])).toBe(
      'This message can not be moderated',
    );
  });

  test('several messages list the non moderable subjects', () => {
    expect(
      assertModerable([
        { moderationStatus: 'accepted', subject: 'A' },
        { moderationStatus: 'pending_moderation', subject: 'B' },
        { moderationStatus: 'rejected', subject: 'C' },
      ]),
    ).toBe('Those messages can not be moderated: A, C.');
  });
});

describe('moderation writes and reject emails (mail_group_message.py:115-141, 233-250)', () => {
  test('accept and reject write the status and moderator', () => {
    expect(moderationWriteValues('accepted', 7)).toEqual({
      moderation_status: 'accepted',
      moderator_id: 7,
    });
    expect(moderationWriteValues('rejected', 7)).toEqual({
      moderation_status: 'rejected',
      moderator_id: 7,
    });
  });

  test('only messages with a sender get a reject email', () => {
    expect(
      rejectEmailRecipients(
        [
          { emailFrom: 'a@test.com', messageId: '<m1@test.com>' },
          { emailFrom: false, messageId: '<m2@test.com>' },
        ],
        'Rejected',
      ),
    ).toEqual([{ emailTo: 'a@test.com', subject: 'Rejected', references: '<m1@test.com>' }]);
  });
});

describe('reject wizard (wizard/mail_group_message_reject.py:19-43)', () => {
  test('the subject is the message subject prefixed with Re', () => {
    expect(rejectWizardSubject('Hello')).toBe('Re: Hello');
    expect(rejectWizardSubject(false)).toBe('Re: ');
  });

  test('an HTML body is empty only with formatting tags', () => {
    expect(isHtmlEmpty('')).toBe(true);
    expect(isHtmlEmpty('<p style="color: red;"><br></p>')).toBe(true);
    expect(isHtmlEmpty('<div><br></div>')).toBe(true);
    expect(isHtmlEmpty('<p>&nbsp;</p>')).toBe(true);
    expect(isHtmlEmpty('<p>Hello</p>')).toBe(false);
    expect(isHtmlEmpty('<span class="fa fa-star"></span>')).toBe(false);
    expect(rejectWizardSendEmail('<p>Hello</p>')).toBe(true);
    expect(rejectWizardSendEmail('<p><br></p>')).toBe(false);
  });

  test('the action and the email decide the message method', () => {
    expect(planRejectWizardAction('reject', true)).toBe('rejectWithComment');
    expect(planRejectWizardAction('reject', false)).toBe('reject');
    expect(planRejectWizardAction('ban', true)).toBe('banWithComment');
    expect(planRejectWizardAction('ban', false)).toBe('ban');
  });
});
