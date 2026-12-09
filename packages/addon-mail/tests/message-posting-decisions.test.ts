import { describe, expect, test } from 'bun:test';

import { decideAuthorSubscription, selectMessageSubtype, splitDirectRecipients } from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_thread.py message_post:
// partner split:2367-2369, subtype:2389-2392, author subscription:2451-2460.

describe('splitDirectRecipients (mail_thread.py:2367-2369)', () => {
  test('a partner in both To and Cc stays in To only', () => {
    expect(splitDirectRecipients([1n, 2n], [2n, 3n])).toEqual({
      partnerIds: [1n, 2n],
      partnerCcIds: [3n],
      allPartnerIds: [1n, 2n, 3n],
    });
  });

  test('missing lists are empty and duplicates are kept', () => {
    expect(splitDirectRecipients()).toEqual({
      partnerIds: [],
      partnerCcIds: [],
      allPartnerIds: [],
    });
    expect(splitDirectRecipients([1n, 1n], [2n, 2n])).toEqual({
      partnerIds: [1n, 1n],
      partnerCcIds: [2n, 2n],
      allPartnerIds: [1n, 1n, 2n, 2n],
    });
  });
});

describe('selectMessageSubtype (mail_thread.py:2389-2392)', () => {
  const note = 20n;

  test('a resolved xmlid overrides the given subtype id', () => {
    expect(selectMessageSubtype({ subtypeXmlidId: 10n, subtypeId: 11n, noteSubtypeId: note })).toBe(
      10n,
    );
  });

  test('a given subtype id is kept when there is no xmlid', () => {
    expect(selectMessageSubtype({ subtypeId: 11n, noteSubtypeId: note })).toBe(11n);
  });

  test('no subtype falls back to mail.mt_note', () => {
    expect(selectMessageSubtype({ noteSubtypeId: note })).toBe(note);
  });

  test('an unresolved xmlid falls back to mail.mt_note, not to subtype id', () => {
    expect(
      selectMessageSubtype({ subtypeXmlidId: null, subtypeId: 11n, noteSubtypeId: note }),
    ).toBe(note);
    expect(selectMessageSubtype({ subtypeXmlidId: 0n, subtypeId: 11n, noteSubtypeId: note })).toBe(
      note,
    );
  });
});

describe('decideAuthorSubscription (mail_thread.py:2451-2460)', () => {
  const base = {
    messageType: 'comment',
    subtypeId: 10n,
    commentSubtypeId: 10n,
    realAuthorId: 7n,
    realAuthorPartnerShare: false,
  };

  test('a manual comment subscribes its internal real author', () => {
    expect(decideAuthorSubscription(base)).toEqual({ authorSubscribe: true, partnerId: 7n });
  });

  test('notification-like message types never subscribe the author', () => {
    for (const messageType of [
      'notification',
      'user_notification',
      'auto_comment',
      'out_of_office',
    ]) {
      expect(decideAuthorSubscription({ ...base, messageType })).toEqual({
        authorSubscribe: false,
        partnerId: null,
      });
    }
  });

  test('another subtype or the skip context disables the subscription', () => {
    expect(decideAuthorSubscription({ ...base, subtypeId: 11n })).toEqual({
      authorSubscribe: false,
      partnerId: null,
    });
    expect(decideAuthorSubscription({ ...base, skip: true })).toEqual({
      authorSubscribe: false,
      partnerId: null,
    });
  });

  test('a share (external) partner is not subscribed', () => {
    expect(decideAuthorSubscription({ ...base, realAuthorPartnerShare: true })).toEqual({
      authorSubscribe: true,
      partnerId: null,
    });
  });

  test('Odoo False partner_share does not block the subscription', () => {
    expect(decideAuthorSubscription({ ...base, realAuthorPartnerShare: null })).toEqual({
      authorSubscribe: true,
      partnerId: 7n,
    });
  });

  test('no real author subscribes nobody', () => {
    expect(decideAuthorSubscription({ ...base, realAuthorId: null })).toEqual({
      authorSubscribe: true,
      partnerId: null,
    });
  });
});
