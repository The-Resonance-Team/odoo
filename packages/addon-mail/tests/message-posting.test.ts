import { describe, expect, test } from 'bun:test';

import { computeNotifyRecipients, computeNotifyRecipientsForExtraNotifications } from '../index';
import type { NotifyRecipientValues, RecipientData } from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_thread.py:
// _notify_get_recipients:4297-4427,
// _notify_get_recipients_for_extra_notifications:4601-4620.

function partnerData(overrides: Partial<RecipientData>): RecipientData {
  return {
    active: true,
    emailNormalized: 'partner@example.com',
    id: 7n,
    isFollower: true,
    name: 'Partner',
    lang: 'en_US',
    groups: [],
    notif: 'inbox',
    share: false,
    uid: 70n,
    ushare: false,
    type: 'user',
    ...overrides,
  };
}

const baseNotify: NotifyRecipientValues = {
  recipients: new Map([[7n, partnerData({})]]),
  pids: [7n],
  partnerCcIds: [],
  authorId: 5n,
  currentUserActive: true,
  currentUserPartnerId: 7n,
  rootPartnerId: 1n,
  incomingEmailsNormalized: [],
  outgoingEmails: [],
};

describe('computeNotifyRecipients (mail_thread.py:4297-4427)', () => {
  test('no partner row and no additional email means nobody', () => {
    expect(computeNotifyRecipients({ ...baseNotify, recipients: new Map() })).toEqual([]);
  });

  test('the real author is skipped by default', () => {
    // The active current user (7n) is the real author of author 5n.
    expect(computeNotifyRecipients(baseNotify)).toEqual([]);
  });

  test('notify_author keeps the author', () => {
    const [recipient] = computeNotifyRecipients({ ...baseNotify, notifyAuthor: true });
    expect(recipient.id).toBe(7n);
  });

  test('a mentioned author is kept only when a direct recipient', () => {
    expect(
      computeNotifyRecipients({ ...baseNotify, notifyAuthorMention: true, pids: [7n] }),
    ).toHaveLength(1);
    expect(
      computeNotifyRecipients({ ...baseNotify, notifyAuthorMention: true, pids: [9n] }),
    ).toHaveLength(0);
  });

  test('inactive partners are skipped, a NULL active flag is kept', () => {
    const recipients = new Map([
      [7n, partnerData({ id: 7n, active: false })],
      [8n, partnerData({ id: 8n, active: null })],
    ]);
    const result = computeNotifyRecipients({ ...baseNotify, recipients, pids: [] });
    expect(result.map((recipient) => recipient.id)).toEqual([8n]);
  });

  test('an address already emailed is skipped', () => {
    const recipients = new Map([
      [7n, partnerData({ id: 7n, emailNormalized: 'already@example.com' })],
      [8n, partnerData({ id: 8n, emailNormalized: 'new@example.com' })],
    ]);
    const result = computeNotifyRecipients({
      ...baseNotify,
      recipients,
      pids: [],
      incomingEmailsNormalized: ['already@example.com'],
    });
    expect(result.map((recipient) => recipient.id)).toEqual([8n]);
  });

  test('Cc partners are flagged', () => {
    const recipients = new Map([
      [7n, partnerData({ id: 7n })],
      [8n, partnerData({ id: 8n })],
    ]);
    const result = computeNotifyRecipients({
      ...baseNotify,
      recipients,
      pids: [7n, 8n],
      partnerCcIds: [8n],
      authorId: null,
      currentUserActive: false,
    });
    expect(result.map((recipient) => [recipient.id, recipient.isCc])).toEqual([
      [7n, false],
      [8n, true],
    ]);
  });

  test('additional outgoing emails become customer recipients', () => {
    const result = computeNotifyRecipients({
      ...baseNotify,
      recipients: new Map(),
      outgoingEmails: [
        { name: 'Customer', email: 'customer@example.com' },
        { email: 'x@example.com' },
      ],
    });
    expect(result).toEqual([
      {
        active: true,
        emailNormalized: 'customer@example.com',
        id: null,
        isCc: false,
        isFollower: false,
        name: 'Customer',
        lang: null,
        groups: [],
        notif: 'email',
        share: true,
        type: 'customer',
        uid: null,
        ushare: false,
      },
      expect.objectContaining({ id: null, name: 'x@example.com', notif: 'email' }),
    ]);
  });

  test('skip_existing drops partners with an existing notification only', () => {
    const recipients = new Map([
      [7n, partnerData({ id: 7n })],
      [8n, partnerData({ id: 8n })],
    ]);
    const values = {
      ...baseNotify,
      recipients,
      pids: [],
      authorId: null,
      currentUserActive: false,
      outgoingEmails: [{ email: 'customer@example.com' }],
      skipExisting: true,
      existingNotificationPartnerIds: [8n],
    };
    const result = computeNotifyRecipients(values);
    expect(result.map((recipient) => recipient.id)).toEqual([7n, null]);
    expect(
      computeNotifyRecipients({ ...values, skipExisting: false }).map((recipient) => recipient.id),
    ).toEqual([7n, 8n, null]);
  });

  test('skip_existing with no partner recipient does not filter', () => {
    const result = computeNotifyRecipients({
      ...baseNotify,
      recipients: new Map(),
      outgoingEmails: [{ email: 'customer@example.com' }],
      skipExisting: true,
      existingNotificationPartnerIds: [8n],
    });
    expect(result).toHaveLength(1);
  });
});

describe('computeNotifyRecipientsForExtraNotifications (mail_thread.py:4601-4620)', () => {
  const recipients = [
    { active: true, id: 5n, notif: 'inbox' },
    { active: true, id: 6n, notif: 'email' },
    { active: false, id: 7n, notif: 'inbox' },
    { active: true, id: null, notif: 'inbox' },
  ];
  const base = {
    recipients,
    messageType: 'comment',
    authorId: 5n,
    subtypeId: 10n,
    importantNotificationSubtypeId: 99n,
  };

  test('a comment notifies everyone but the author', () => {
    expect([...computeNotifyRecipientsForExtraNotifications(base)]).toEqual([6n]);
  });

  test('whatsapp messages behave like comments', () => {
    expect([
      ...computeNotifyRecipientsForExtraNotifications({ ...base, messageType: 'whatsapp_message' }),
    ]).toEqual([6n]);
  });

  test('notification types also exclude recipients outside the inbox', () => {
    expect([
      ...computeNotifyRecipientsForExtraNotifications({ ...base, messageType: 'notification' }),
    ]).toEqual([]);
  });

  test('the important-notification subtype keeps email recipients', () => {
    expect([
      ...computeNotifyRecipientsForExtraNotifications({
        ...base,
        messageType: 'notification',
        subtypeId: 99n,
      }),
    ]).toEqual([6n]);
  });

  test('no active partner with an id returns empty, as does an unknown type', () => {
    expect(computeNotifyRecipientsForExtraNotifications({ ...base, recipients: [] }).size).toBe(0);
    expect(
      computeNotifyRecipientsForExtraNotifications({ ...base, messageType: 'unknown' }).size,
    ).toBe(0);
  });
});
