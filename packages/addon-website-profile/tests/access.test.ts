import { describe, expect, test } from 'bun:test';

import {
  AVATAR_FIELDS,
  DEFAULT_KARMA_PROFILE_MIN,
  PROFILE_KARMA_MESSAGE,
  PROFILE_PRIVATE_MESSAGE,
  checkAvatarAccess,
  checkUserProfileAccess,
  isAllowedAvatarField,
  profileAccessDenialMessage,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_profile/controllers/main.py:29-60
// and models/website.py:10. website_profile has no unit tests for these
// helpers, so the cases derive from the source.

const baseAccess = {
  userId: 5,
  currentUserId: 1,
  userExists: true,
  websitePublished: true,
  visitorKarma: 1000,
};

describe('checkAvatarAccess (_check_avatar_access, main.py:29-39)', () => {
  test('an unknown user has no avatar', () => {
    expect(checkAvatarAccess(null)).toBe(false);
    expect(checkAvatarAccess(undefined)).toBe(false);
  });

  test('only a published user with positive karma is visible', () => {
    expect(checkAvatarAccess({ websitePublished: true, karma: 1 })).toBe(true);
    expect(checkAvatarAccess({ websitePublished: true, karma: 0 })).toBe(false);
    expect(checkAvatarAccess({ websitePublished: true, karma: -1 })).toBe(false);
    expect(checkAvatarAccess({ websitePublished: false, karma: 10 })).toBe(false);
  });
});

describe('checkUserProfileAccess (_check_user_profile_access, main.py:41-60)', () => {
  test('the visitor can always see their own profile', () => {
    expect(
      checkUserProfileAccess({
        ...baseAccess,
        userId: 1,
        currentUserId: 1,
        userExists: false,
        websitePublished: false,
        visitorKarma: 0,
      }),
    ).toEqual({ allowed: true });
  });

  test('an unpublished profile is private before anything else is checked', () => {
    expect(checkUserProfileAccess({ ...baseAccess, websitePublished: false })).toEqual({
      allowed: false,
      reason: 'private',
    });
    // Branch order: private wins over a missing record and over low karma.
    expect(
      checkUserProfileAccess({
        ...baseAccess,
        userExists: false,
        websitePublished: false,
        visitorKarma: 0,
      }),
    ).toEqual({ allowed: false, reason: 'private' });
  });

  test('a missing published profile is not found', () => {
    expect(checkUserProfileAccess({ ...baseAccess, userExists: false })).toEqual({
      allowed: false,
      reason: 'not_found',
    });
  });

  test('karma below the website minimum is denied, at the minimum is allowed', () => {
    expect(checkUserProfileAccess({ ...baseAccess, visitorKarma: 149 })).toEqual({
      allowed: false,
      reason: 'karma',
    });
    expect(checkUserProfileAccess({ ...baseAccess, visitorKarma: 150 })).toEqual({ allowed: true });
    expect(
      checkUserProfileAccess({ ...baseAccess, visitorKarma: 199, karmaProfileMin: 200 }),
    ).toEqual({ allowed: false, reason: 'karma' });
    expect(
      checkUserProfileAccess({ ...baseAccess, visitorKarma: 200, karmaProfileMin: 200 }),
    ).toEqual({ allowed: true });
  });

  test('the karma minimum defaults to 150', () => {
    expect(DEFAULT_KARMA_PROFILE_MIN).toBe(150);
  });

  test('denial messages are the English source strings, and not_found has no message', () => {
    expect(profileAccessDenialMessage('private')).toBe(PROFILE_PRIVATE_MESSAGE);
    expect(profileAccessDenialMessage('karma')).toBe(PROFILE_KARMA_MESSAGE);
    expect(profileAccessDenialMessage('not_found')).toBeNull();
    expect(PROFILE_PRIVATE_MESSAGE).toBe('This profile is private!');
    expect(PROFILE_KARMA_MESSAGE).toBe("Not have enough karma to view other users' profile.");
  });
});

describe('isAllowedAvatarField (get_user_profile_avatar, main.py:88-89)', () => {
  test('accepts exactly the four image fields', () => {
    expect(AVATAR_FIELDS).toEqual(['image_128', 'image_256', 'avatar_128', 'avatar_256']);
    for (const field of AVATAR_FIELDS) {
      expect(isAllowedAvatarField(field)).toBe(true);
    }
    expect(isAllowedAvatarField('image_1024')).toBe(false);
    expect(isAllowedAvatarField('avatar_512')).toBe(false);
    expect(isAllowedAvatarField('')).toBe(false);
  });
});
