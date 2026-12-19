import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_MESSAGE_IS_FOLLOWER,
  computeFollowResult,
  computeNoCreate,
  parseFollowerState,
  selectFollowPartner,
  selectPartnerFinder,
  shouldStorePartnerInSession,
  shouldSubscribe,
} from '@odoo/addon-website-mail';

// Odoo 20 source: odoo-old/addons/website_mail/controllers/main.py:10-57.
// website_mail ships no tests; the expected values are transcribed from the
// source.

describe('DEFAULT_MESSAGE_IS_FOLLOWER (main.py:11)', () => {
  test('the route default is on', () => {
    expect(DEFAULT_MESSAGE_IS_FOLLOWER).toBe('on');
  });
});

describe('parseFollowerState (main.py:23)', () => {
  test('only the exact string on means following', () => {
    expect(parseFollowerState('on')).toBe(true);
    expect(parseFollowerState('off')).toBe(false);
    expect(parseFollowerState('')).toBe(false);
    expect(parseFollowerState('ON')).toBe(false);
    expect(parseFollowerState('true')).toBe(false);
  });
});

describe('computeFollowResult (main.py:24-26, 49)', () => {
  test('a missing record answers false', () => {
    expect(computeFollowResult(false, 'off')).toBe(false);
    expect(computeFollowResult(false, 'on')).toBe(false);
  });

  test('a follower is unsubscribed and the new state is false', () => {
    expect(computeFollowResult(true, 'on')).toBe(false);
  });

  test('a non-follower is subscribed and the new state is true', () => {
    expect(computeFollowResult(true, 'off')).toBe(true);
    expect(computeFollowResult(true, '')).toBe(true);
  });
});

describe('shouldSubscribe (main.py:48, 51-57)', () => {
  test('subscribes exactly when the visitor is not following', () => {
    expect(shouldSubscribe('off')).toBe(true);
    expect(shouldSubscribe('on')).toBe(false);
  });
});

describe('shouldStorePartnerInSession (main.py:44-46)', () => {
  test('stores the partner only when subscribing', () => {
    expect(shouldStorePartnerInSession('off')).toBe(true);
    expect(shouldStorePartnerInSession('on')).toBe(false);
  });
});

describe('computeNoCreate (main.py:35-40)', () => {
  test('a failed recaptcha verification disables partner creation', () => {
    expect(computeNoCreate(false)).toBe(true);
  });

  test('a passed verification allows partner creation', () => {
    expect(computeNoCreate(true)).toBe(false);
  });
});

describe('selectFollowPartner (main.py:31-32, 41-42)', () => {
  test('a logged-in user follows as their own partner', () => {
    expect(
      selectFollowPartner({ isPublicUser: false, userPartnerId: 7n, emailPartnerId: 9n }),
    ).toBe(7n);
  });

  test('a public visitor follows as the partner found from the email', () => {
    expect(selectFollowPartner({ isPublicUser: true, userPartnerId: 7n, emailPartnerId: 9n })).toBe(
      9n,
    );
  });

  test('an unresolved email partner stays null', () => {
    expect(
      selectFollowPartner({ isPublicUser: true, userPartnerId: 7n, emailPartnerId: null }),
    ).toBeNull();
  });
});

describe('selectPartnerFinder (main.py:41)', () => {
  test('the record is used when its model has the email lookup', () => {
    expect(selectPartnerFinder(true)).toBe('record');
  });

  test('mail.thread is used otherwise', () => {
    expect(selectPartnerFinder(false)).toBe('mail.thread');
  });
});
