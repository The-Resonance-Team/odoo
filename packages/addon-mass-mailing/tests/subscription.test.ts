import { describe, expect, test } from 'bun:test';

import {
  computeContactToListMessage,
  computeOptOutDatetime,
  noContactDetailsMessage,
  normalizeSubscriptionValues,
  partitionSubscriptionLists,
  planContactListAdd,
  planSubscriptionSwitch,
  subscriptionUpdateMessage,
  unsubscribedListName,
} from '../index';

const now = new Date(Date.UTC(2026, 0, 1));

describe('mailing.subscription computes', () => {
  test('_compute_opt_out_datetime (mailing_subscription.py:42-46)', () => {
    expect(computeOptOutDatetime(true, now)).toEqual(now);
    expect(computeOptOutDatetime(false, now)).toBe(false);
  });

  test('create/write normalization (mailing_subscription.py:48-58)', () => {
    expect(normalizeSubscriptionValues({ opt_out_datetime: now })).toEqual({
      opt_out_datetime: now,
      opt_out: true,
    });
    expect(normalizeSubscriptionValues({ opt_out_reason_id: 2 })).toEqual({
      opt_out_reason_id: 2,
      opt_out: true,
    });
    expect(normalizeSubscriptionValues({ list_id: 3 })).toEqual({ list_id: 3 });
  });
});

describe('_update_subscription_from_email switching (mailing_list.py:351-415)', () => {
  const subscriptions = [
    { listId: 1, optOut: false },
    { listId: 2, optOut: true },
  ];

  test('opting out flips opted-in subscriptions of the target lists', () => {
    expect(planSubscriptionSwitch({ optOut: true, subscriptions, targetListIds: [1] })).toEqual({
      optOutListIds: [1],
      optInListIds: [],
      missingListIds: [],
      updatedListIds: [1],
      action: 'unsubscribe',
    });
    expect(
      planSubscriptionSwitch({ optOut: true, subscriptions, targetListIds: [3] }).action,
    ).toBeNull();
  });

  test('opting in flips opted-out subscriptions and creates missing ones', () => {
    expect(
      planSubscriptionSwitch({ optOut: false, subscriptions, targetListIds: [1, 2, 3] }),
    ).toEqual({
      optOutListIds: [],
      optInListIds: [2],
      missingListIds: [3],
      updatedListIds: [2, 3],
      action: 'subscribe',
    });
    expect(
      planSubscriptionSwitch({ optOut: false, subscriptions, targetListIds: [1] }).action,
    ).toBeNull();
  });

  test('the note body names the lists (mailing_list.py:395-404)', () => {
    expect(
      subscriptionUpdateMessage({ contactName: 'Ada', listNames: ['A', 'B'], optOut: true }),
    ).toBe(
      '<p>Ada unsubscribed from the following mailing list(s)</p><ul><li>A</li><li>B</li></ul>',
    );
    expect(subscriptionUpdateMessage({ contactName: 'Ada', listNames: ['A'], optOut: false })).toBe(
      '<p>Ada subscribed to the following mailing list(s)</p><ul><li>A</li></ul>',
    );
  });
});

describe('mailing.contact.to.list wizard', () => {
  test('_add_contacts_to_mailing_list (mailing_contact_to_list.py:122-137)', () => {
    expect(
      planContactListAdd({
        contactIds: [1, 2, 3],
        subscribedContactIds: new Set([2, 3]),
        optedOutContactIds: new Set([2]),
      }),
    ).toEqual({ toAddIds: [1], optedOutCount: 1 });
  });

  test('notification parts (mailing_contact_to_list.py:68-120)', () => {
    expect(
      computeContactToListMessage({ nbAdded: 2, nbAlreadyInAll: 1, nbOptOut: 1, nbNoDetails: 3 }),
    ).toEqual({
      parts: ['2 added', '1 already subscribed', '1 opted out', '3 ignored (no email)'],
      notificationType: 'success',
    });
    expect(
      computeContactToListMessage({ nbAdded: 0, nbAlreadyInAll: 0, nbOptOut: 0, nbNoDetails: 0 }),
    ).toEqual({ parts: ['0 added'], notificationType: 'info' });
    expect(noContactDetailsMessage(4)).toBe('4 ignored (no email)');
  });
});

describe('unsubscribe page values (controllers/main.py:188-259)', () => {
  test('the unsubscribed list label hides private lists', () => {
    expect(unsubscribedListName({ listNames: ['A', 'B'], publicFlags: [false, false] })).toBe(
      'You are no longer part of our mailing list(s).',
    );
    expect(unsubscribedListName({ listNames: ['A'], publicFlags: [false] })).toBe(
      'You are no longer part of our mailing list(s).',
    );
    expect(unsubscribedListName({ listNames: ['A'], publicFlags: [true] })).toBe(
      'You are no longer part of the A mailing list.',
    );
    expect(unsubscribedListName({ listNames: ['A', 'B'], publicFlags: [true, false] })).toBe(
      'You are no longer part of the A mailing list.',
    );
  });

  test('opted-in public lists, then opted-out lists outside them', () => {
    expect(
      partitionSubscriptionLists([
        { listId: 1, optOut: false, listIsPublic: true, listActive: true },
        { listId: 2, optOut: true, listIsPublic: true, listActive: true },
        { listId: 3, optOut: true, listIsPublic: false, listActive: true },
        { listId: 4, optOut: true, listIsPublic: true, listActive: false },
        { listId: 1, optOut: true, listIsPublic: true, listActive: true },
      ]),
    ).toEqual({ listsOptin: [1], listsOptout: [2, 3] });
  });
});
