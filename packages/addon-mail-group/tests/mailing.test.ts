// Ports of the mailing decisions. Sources: mail_group.py:24-25, 410-486,
// 524-534, 661-713. The batch case is Odoo's test_batch_send
// (tests/test_mail_group_message.py:14-46), the author case
// test_email_not_sent_to_author (tests/test_mail_group_message.py:88-102).
import { describe, expect, test } from 'bun:test';

import {
  cleanEmailBody,
  footerTemplateValues,
  GROUP_SEND_BATCH_SIZE,
  mailingBatchSize,
  mailingHeaders,
  memberEmailMap,
  nextMembersCount,
  planMailingBatches,
  prepareActionToken,
  subscriptionAction,
  subscriptionConfirmUrl,
  unsubscribeOneclickUrl,
} from '../index';

describe('_notify_members recipients (mail_group.py:410-486)', () => {
  test('the configured batch size falls back to 500', () => {
    expect(mailingBatchSize(undefined)).toBe(GROUP_SEND_BATCH_SIZE);
    expect(mailingBatchSize(0)).toBe(500);
    expect(mailingBatchSize(10)).toBe(10);
  });

  test('one entry per normalized email, the last value wins', () => {
    const map = memberEmailMap([
      { email: '"A" <a@test.com>' },
      { email: 'A <A@test.com>' },
      { email: '' },
    ]);
    expect([...map]).toEqual([
      ['a@test.com', 'A <A@test.com>'],
      ['', ''],
    ]);
  });

  test('42 members split by 10 send 41 mails, the author skipped (test_batch_send)', () => {
    const members = Array.from({ length: 42 }, (_, index) => ({
      email: `emu-${index}@example.com`,
    }));
    const batches = planMailingBatches(members, 'emu-0@example.com', 10);
    expect(batches.map((batch) => batch.length)).toEqual([10, 10, 10, 10, 1]);
    expect(batches.flat()).toHaveLength(41);
    expect(batches.flat().map((recipient) => recipient.email)).not.toContain('emu-0@example.com');
  });

  test('the author is skipped by normalized email (test_email_not_sent_to_author)', () => {
    expect(planMailingBatches([{ email: 'Me <me@test.com>' }], 'me@test.com', 10)).toEqual([]);
  });
});

describe('SMTP headers and footer (mail_group.py:440-474)', () => {
  const input = {
    baseUrl: 'https://example.com',
    groupSlug: 'test-group',
    groupName: 'Test group',
    aliasEmail: 'test.group@example.com',
    memberEmail: '"Member 1" <member_1@test.com>',
    unsubscribeUrl: 'https://example.com/group/1/unsubscribe_oneclick?email=x&token=t',
    parentMessageId: '<parent@example.com>',
  };

  test('the mailing list headers', () => {
    expect(mailingHeaders(input)).toMatchObject({
      'List-Archive': '<https://example.com/groups/test-group>',
      'List-Subscribe':
        '<https://example.com/groups?email=%22Member%201%22%20%3Cmember_1%40test.com%3E>',
      'List-Unsubscribe': '<https://example.com/group/1/unsubscribe_oneclick?email=x&token=t>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      Precedence: 'list',
      'X-Auto-Response-Suppress': 'OOF',
      'List-Id': '<test.group@example.com>',
      'List-Post': '<mailto:test.group@example.com>',
      'X-Forge-To': '"Test group" <test.group@example.com>',
      'In-Reply-To': '<parent@example.com>',
    });
  });

  test('no alias and no parent leave their headers out', () => {
    const headers = mailingHeaders({
      baseUrl: 'https://example.com',
      groupSlug: 'g',
      unsubscribeUrl: 'https://example.com/u',
    });
    expect(headers).not.toHaveProperty('List-Id');
    expect(headers).not.toHaveProperty('In-Reply-To');
  });

  test('extra headers from mail.thread are kept first', () => {
    expect(
      mailingHeaders({
        baseUrl: 'https://example.com',
        groupSlug: 'g',
        unsubscribeUrl: 'https://example.com/u',
        extraHeaders: { 'X-Odoo-Objects': 'mail.group-1' },
      })['X-Odoo-Objects'],
    ).toBe('mail.group-1');
  });

  test('the footer template values', () => {
    expect(
      footerTemplateValues({
        baseUrl: 'https://example.com',
        groupSlug: 'test-group',
        aliasEmail: 'test.group@example.com',
        unsubscribeUrl: 'https://example.com/u',
      }),
    ).toEqual({
      mailto: 'test.group@example.com',
      group_url: 'https://example.com/groups/test-group',
      unsub_label: 'https://example.com/groups?unsubscribe',
      unsub_url: 'https://example.com/u',
    });
  });
});

describe('subscription URLs (mail_group.py:661-713)', () => {
  test('the one-click unsubscribe URL encodes the query', () => {
    expect(unsubscribeOneclickUrl('https://example.com', 7, 'member+tag@test.com', 'abc')).toBe(
      'https://example.com/group/7/unsubscribe_oneclick?email=member%2Btag%40test.com&token=abc',
    );
  });

  test('the action token validates the action and the email', () => {
    expect(prepareActionToken('subscribe', '"Bob" <bob@test.com>')).toEqual({
      action: 'subscribe',
      email: 'bob@test.com',
    });
    expect(prepareActionToken('foo', 'bob@test.com')).toEqual({
      error: 'Invalid action for URL generation (foo)',
    });
    expect(prepareActionToken('subscribe', 'Alice')).toEqual({
      error: 'Email Alice is invalid',
    });
  });

  test('the confirmation URL keeps the given email', () => {
    expect(
      subscriptionConfirmUrl({
        baseUrl: 'https://example.com',
        groupId: 7,
        email: '"Bob" <bob@test.com>',
        action: 'unsubscribe',
        token: 'tok',
      }),
    ).toEqual({
      url: 'https://example.com/group/unsubscribe-confirm?group_id=7&email=%22Bob%22+%3Cbob%40test.com%3E&token=tok',
    });
  });

  test('an invalid action or email returns the error', () => {
    expect(
      subscriptionConfirmUrl({
        baseUrl: 'https://example.com',
        groupId: 7,
        email: 'bob@test.com',
        action: 'foo',
        token: 'tok',
      }),
    ).toEqual({ error: 'Invalid action for URL generation (foo)' });
  });
});

describe('portal interaction helpers (static/src/interactions/mail_group.js)', () => {
  test('the action depends on membership and the forced unsubscribe', () => {
    expect(subscriptionAction(false, false)).toBe('subscribe');
    expect(subscriptionAction(true, false)).toBe('unsubscribe');
    expect(subscriptionAction(false, true)).toBe('unsubscribe');
  });

  test('the member counter follows the response and stays non negative', () => {
    expect(nextMembersCount(3, 'added')).toBe(4);
    expect(nextMembersCount(3, 'removed')).toBe(2);
    expect(nextMembersCount(0, 'removed')).toBe(0);
    expect(nextMembersCount(3, 'email_sent')).toBe(3);
  });
});

describe('_clean_email_body (mail_group.py:524-534; test_clean_email_body)', () => {
  test('the footer element is removed and the body kept', () => {
    const body =
      '<div>Test email body<div id="o_mg_message_footer"><p>Test remove footer</p><div>inner</div></div></div>';
    const result = cleanEmailBody(body);
    expect(result).toContain('Test email body');
    expect(result).not.toContain('Test remove footer');
    expect(result).not.toContain('o_mg_message_footer');
    expect(result).toBe('<div>Test email body</div>');
  });

  test('the marker is a substring of the id, attributes and case free', () => {
    expect(
      cleanEmailBody(
        '<p>keep</p><DIV class="x" ID=\'prefix_o_mg_message_footer\'>drop</DIV><p>tail</p>',
      ),
    ).toBe('<p>keep</p><p>tail</p>');
  });

  test('a sibling after the footer is kept', () => {
    expect(cleanEmailBody('<div>keep<div id="o_mg_message_footer">x</div><p>tail</p></div>')).toBe(
      '<div>keep<p>tail</p></div>',
    );
  });
});
