import { describe, expect, test } from 'bun:test';

import {
  COUNTRY_CHANGE_DENIED_MESSAGE,
  EDIT_PROFILE_DENIED_MESSAGE,
  canEditProfile,
  checkCountryChangeAllowed,
  checkProfileEditAllowed,
  editProfileValues,
  resolveEditedUserId,
  shouldResetValidationEmailSent,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_profile/controllers/main.py:129-152,
// views/website_profile.xml:104,117 and controllers/portal.py:10-19.

describe('canEditProfile (main.py:133-134, views:104,117)', () => {
  test('admin always, otherwise own profile with non-zero karma', () => {
    expect(canEditProfile({ isAdmin: true, isOwnProfile: false, karma: 0 })).toBe(true);
    expect(canEditProfile({ isAdmin: false, isOwnProfile: true, karma: 3 })).toBe(true);
    expect(canEditProfile({ isAdmin: false, isOwnProfile: true, karma: -1 })).toBe(true);
    expect(canEditProfile({ isAdmin: false, isOwnProfile: true, karma: 0 })).toBe(false);
    expect(canEditProfile({ isAdmin: false, isOwnProfile: false, karma: 3 })).toBe(false);
  });

  test('the denial message is the source string', () => {
    expect(checkProfileEditAllowed({ isAdmin: false, isOwnProfile: false, karma: 3 })).toBe(
      EDIT_PROFILE_DENIED_MESSAGE,
    );
    expect(EDIT_PROFILE_DENIED_MESSAGE).toBe('You are not allowed to edit this user');
    expect(checkProfileEditAllowed({ isAdmin: true, isOwnProfile: false, karma: 0 })).toBeNull();
  });
});

describe('resolveEditedUserId (main.py:131-132)', () => {
  test('0 or absent falls back to the current user', () => {
    expect(resolveEditedUserId(0, 4)).toBe(4);
    expect(resolveEditedUserId(null, 4)).toBe(4);
    expect(resolveEditedUserId(undefined, 4)).toBe(4);
    expect(resolveEditedUserId(7, 4)).toBe(7);
  });
});

describe('editProfileValues (main.py:135-148)', () => {
  const kwargs = {
    name: 'Name',
    website: 'https://example.com',
    email: 'user@example.com',
    city: 'City',
    country_id: 5,
    website_description: '<p>About</p>',
    image_1920: 'image',
    website_published: true,
  };

  test('always carries the six base values', () => {
    const values = editProfileValues({}, { currentUserId: 1, userId: 2 });
    expect(values).toEqual({
      name: undefined,
      website: undefined,
      email: undefined,
      city: undefined,
      countryId: undefined,
      websiteDescription: undefined,
    });
  });

  test('image_1920 is kept only when the key is present', () => {
    expect('image1920' in editProfileValues({}, { currentUserId: 1, userId: 2 })).toBe(false);
    expect(
      'image1920' in editProfileValues({ image_1920: undefined }, { currentUserId: 1, userId: 2 }),
    ).toBe(true);
    expect(editProfileValues(kwargs, { currentUserId: 1, userId: 2 }).image1920).toBe('image');
  });

  test('website_published is written only for the current user', () => {
    expect(editProfileValues(kwargs, { currentUserId: 1, userId: 1 }).websitePublished).toBe(true);
    expect('websitePublished' in editProfileValues(kwargs, { currentUserId: 1, userId: 2 })).toBe(
      false,
    );
  });
});

describe('checkCountryChangeAllowed (main.py:150-151)', () => {
  test('a country change is denied once documents were issued', () => {
    expect(
      checkCountryChangeAllowed({ canEditCountry: false, newCountryId: 6, currentCountryId: 5 }),
    ).toBe(COUNTRY_CHANGE_DENIED_MESSAGE);
    expect(COUNTRY_CHANGE_DENIED_MESSAGE).toBe(
      'Changing the country is not allowed once document(s) have been issued for your account. Please contact us directly for this operation.',
    );
  });

  test('same country or editable country passes', () => {
    expect(
      checkCountryChangeAllowed({ canEditCountry: false, newCountryId: 5, currentCountryId: 5 }),
    ).toBeNull();
    expect(
      checkCountryChangeAllowed({
        canEditCountry: false,
        newCountryId: null,
        currentCountryId: null,
      }),
    ).toBeNull();
    expect(
      checkCountryChangeAllowed({ canEditCountry: true, newCountryId: 6, currentCountryId: 5 }),
    ).toBeNull();
  });

  test('Python compares an absent kwarg (None) with an empty Many2one (False) as different', () => {
    expect(
      checkCountryChangeAllowed({
        canEditCountry: false,
        newCountryId: undefined,
        currentCountryId: null,
      }),
    ).toBe(COUNTRY_CHANGE_DENIED_MESSAGE);
    expect(
      checkCountryChangeAllowed({
        canEditCountry: false,
        newCountryId: undefined,
        currentCountryId: 5,
      }),
    ).toBe(COUNTRY_CHANGE_DENIED_MESSAGE);
  });
});

describe('shouldResetValidationEmailSent (portal.py:10-19)', () => {
  test('only the current user partner, with an email key that changed', () => {
    expect(
      shouldResetValidationEmailSent({
        isCurrentUserPartner: true,
        addressValues: { email: 'new@example.com' },
        partnerEmail: 'old@example.com',
      }),
    ).toBe(true);
    expect(
      shouldResetValidationEmailSent({
        isCurrentUserPartner: true,
        addressValues: { email: 'same@example.com' },
        partnerEmail: 'same@example.com',
      }),
    ).toBe(false);
    expect(
      shouldResetValidationEmailSent({
        isCurrentUserPartner: true,
        addressValues: {},
        partnerEmail: 'old@example.com',
      }),
    ).toBe(false);
    expect(
      shouldResetValidationEmailSent({
        isCurrentUserPartner: false,
        addressValues: { email: 'new@example.com' },
        partnerEmail: 'old@example.com',
      }),
    ).toBe(false);
  });
});
