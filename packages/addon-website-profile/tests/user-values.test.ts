import { describe, expect, test } from 'bun:test';

import {
  prepareAllUsersValues,
  prepareUserProfileValues,
  prepareUserValues,
  stripEditTranslations,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_profile/controllers/main.py:62-82,
// 193-205.

describe('prepareUserValues (main.py:62-70)', () => {
  test('session flags default to false', () => {
    expect(prepareUserValues({ user: { id: 1 }, isPublicUser: false })).toEqual({
      user: { id: 1 },
      isPublicUser: false,
      validationEmailSent: false,
      validationEmailDone: false,
    });
  });

  test('session flags are kept when set', () => {
    expect(
      prepareUserValues({
        user: { id: 1 },
        isPublicUser: true,
        session: { validationEmailSent: true, validationEmailDone: true },
      }),
    ).toEqual({
      user: { id: 1 },
      isPublicUser: true,
      validationEmailSent: true,
      validationEmailDone: true,
    });
  });
});

describe('stripEditTranslations (main.py:63)', () => {
  test('removes the key from a copy', () => {
    const params = { edit_translations: true, search: 'bob' };
    expect(stripEditTranslations(params)).toEqual({ search: 'bob' });
    expect(params).toEqual({ edit_translations: true, search: 'bob' });
  });
});

describe('prepareUserProfileValues (main.py:75-82)', () => {
  test('can_edit_country requires a partner', () => {
    expect(
      prepareUserProfileValues({
        currentUserId: 1,
        user: { id: 2 },
        hasPartner: false,
        canEditCountry: true,
      }),
    ).toEqual({
      uid: 1,
      user: { id: 2 },
      mainObject: { id: 2 },
      isProfilePage: true,
      canEditCountry: false,
    });
    expect(
      prepareUserProfileValues({
        currentUserId: 1,
        user: { id: 2 },
        hasPartner: true,
        canEditCountry: true,
      }).canEditCountry,
    ).toBe(true);
  });
});

describe('prepareAllUsersValues (main.py:193-205)', () => {
  test('maps each user and keeps every badge in the count', () => {
    expect(
      prepareAllUsersValues([
        {
          id: 1,
          name: 'Bob',
          companyName: 'Company',
          rankName: 'Gold',
          karma: 42,
          badgeCount: 3,
          websitePublished: true,
        },
        { id: 2, name: 'Alice', karma: 0, badgeCount: 0, websitePublished: false },
      ]),
    ).toEqual([
      {
        id: 1,
        name: 'Bob',
        companyName: 'Company',
        rank: 'Gold',
        karma: 42,
        badgeCount: 3,
        websitePublished: true,
      },
      {
        id: 2,
        name: 'Alice',
        companyName: null,
        rank: null,
        karma: 0,
        badgeCount: 0,
        websitePublished: false,
      },
    ]);
  });
});
