import { describe, expect, test } from 'bun:test';

import { decodeAttachments, mailTimestampSeconds, planLogMail } from '@odoo/addon-mail-plugin';
import type { LogMailInput } from '@odoo/addon-mail-plugin';

// Odoo 20 source: addons/mail_plugin/controllers/mail_plugin.py
// log_mail_content :135-184.

const base: LogMailInput = {
  model: 'res.partner',
  resId: 12,
  body: '<p>Hello</p>',
  emailFrom: 'from@example.com',
  emailTo: 'to@example.com',
  emailCc: 'cc@example.com',
  subject: 'Subject',
  timestamp: 1700000000000,
  applicationName: 'Gmail',
  userName: 'Jane',
  userId: 7,
  formattedDate: 'Dec 20, 2026',
};

describe('planLogMail (log_mail_content, mail_plugin.py:135-184)', () => {
  test('a model outside the write whitelist is forbidden', () => {
    expect(planLogMail({ ...base, model: 'res.users' })).toEqual({
      kind: 'forbidden',
      model: 'res.users',
      resId: 12,
      allowedModels: ['res.partner'],
    });
  });

  test('the body is Sent on info + raw body + the Logged from footer', () => {
    const plan = planLogMail(base);
    expect(plan.kind).toBe('post');
    if (plan.kind !== 'post') return;
    expect(plan.timestampSeconds).toBe(1700000000);
    expect(plan.values).toEqual({
      subject: 'Subject',
      body:
        '<span>Sent on: Dec 20, 2026</span><br/>' +
        '<p>Hello</p>' +
        '<br/><br/> Logged from <b>Gmail</b> <i title="Jane #7">by Jane</i>',
      email_from: 'from@example.com',
      attachments: null,
      message_type: 'email',
      incoming_email_to: 'to@example.com',
      incoming_email_cc: 'cc@example.com',
    });
  });

  test('interpolated values are escaped like Markup, the body is not', () => {
    const plan = planLogMail({
      ...base,
      body: '<b>raw</b>',
      applicationName: 'A&B <app>',
      userName: 'O\'Neil "Q"',
      formattedDate: 'a < b',
    });
    if (plan.kind !== 'post') throw new Error('expected a post plan');
    expect(plan.values.body).toBe(
      '<span>Sent on: a &lt; b</span><br/>' +
        '<b>raw</b>' +
        '<br/><br/> Logged from <b>A&amp;B &lt;app&gt;</b> ' +
        '<i title="O&#39;Neil &#34;Q&#34; #7">by O&#39;Neil &#34;Q&#34;</i>',
    );
  });

  test('missing optional fields become null', () => {
    const plan = planLogMail({
      model: 'res.partner',
      resId: 1,
      body: '',
      timestamp: 0,
      applicationName: 'Outlook',
      userName: 'Bob',
      userId: 1,
      formattedDate: 'today',
    });
    if (plan.kind !== 'post') throw new Error('expected a post plan');
    expect(plan.values.subject).toBeNull();
    expect(plan.values.email_from).toBeNull();
    expect(plan.values.incoming_email_to).toBeNull();
    expect(plan.values.incoming_email_cc).toBeNull();
  });
});

describe('mailTimestampSeconds (mail_plugin.py:165)', () => {
  test('int(timestamp / 1000) truncates toward zero', () => {
    expect(mailTimestampSeconds(1700000000999)).toBe(1700000000);
    expect(mailTimestampSeconds(1500)).toBe(1);
    expect(mailTimestampSeconds(-1500)).toBe(-1);
  });
});

describe('decodeAttachments (mail_plugin.py:159-163)', () => {
  test('base64 contents are decoded to bytes', () => {
    const decoded = decodeAttachments([['a.txt', Buffer.from('hello').toString('base64')]]);
    expect(decoded).not.toBeNull();
    expect(decoded?.[0]?.[0]).toBe('a.txt');
    expect(new TextDecoder().decode(decoded?.[0]?.[1])).toBe('hello');
  });

  test('a falsy input stays null and an empty list stays empty', () => {
    expect(decodeAttachments(null)).toBeNull();
    expect(decodeAttachments(undefined)).toBeNull();
    expect(decodeAttachments([])).toEqual([]);
  });

  test('invalid base64 content throws instead of posting', () => {
    expect(() => decodeAttachments([['a.txt', 'A']])).toThrow(
      'Invalid base64 content for attachment a.txt',
    );
  });
});
