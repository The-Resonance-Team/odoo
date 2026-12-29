// Tests for the mailing.contact <-> res.partner matching helpers.
import { describe, expect, test } from 'bun:test';

import {
  compareTuples,
  fromPartnersGetCreateVals,
  getMatchUniqueFieldNames,
  getSortKey,
  isPartnerCompatible,
  matchingKeys,
  selectBestMailingContact,
} from '../index';

describe('_is_partner_compatible (mailing_contact.py:468-476)', () => {
  const matchFields = ['email_normalized', 'phone'];

  test('matching fields count, a mismatch gives zero', () => {
    expect(
      isPartnerCompatible({
        contact: { email_normalized: 'a@x.com', phone: '1' },
        partner: { email_normalized: 'a@x.com', phone: '1' },
        matchFields,
      }),
    ).toBe(2);
    expect(
      isPartnerCompatible({
        contact: { email_normalized: 'a@x.com', phone: '1' },
        partner: { email_normalized: 'a@x.com', phone: '2' },
        matchFields,
      }),
    ).toBe(0);
  });

  test('no common field or no partner gives zero', () => {
    expect(
      isPartnerCompatible({
        contact: { email_normalized: 'a@x.com' },
        partner: { phone: '1' },
        matchFields,
      }),
    ).toBe(0);
    expect(
      isPartnerCompatible({ contact: { email_normalized: 'a@x.com' }, partner: null, matchFields }),
    ).toBe(0);
  });

  test('the default match field is the normalized email (mailing_contact.py:441-442)', () => {
    expect(getMatchUniqueFieldNames()).toEqual(['email_normalized']);
  });
});

describe('_matching_keys (mailing_contact.py:387-394)', () => {
  test('every non-all-false combination', () => {
    expect(matchingKeys({ email: 'a@x.com', phone: '1' }, ['email', 'phone'])).toEqual([
      ['a@x.com', '1'],
      ['a@x.com'],
      ['1'],
    ]);
    expect(matchingKeys({ email: 'a@x.com' }, ['email'])).toEqual([['a@x.com']]);
    expect(matchingKeys({ email: false }, ['email'])).toEqual([]);
  });
});

describe('_get_sort_key (mailing_contact.py:444-466)', () => {
  test('priority: opted out of active list, subscribed, active count, matches, id', () => {
    const subscriptions = [
      { listId: 1, optOut: false },
      { listId: 2, optOut: true },
    ];
    expect(getSortKey({ subscriptions, listId: 2, partnerMatches: 1, id: 5 })).toEqual([
      true,
      true,
      1,
      1,
      5,
    ]);
    expect(getSortKey({ subscriptions, listId: 1, partnerMatches: 0, id: 5 })).toEqual([
      false,
      true,
      1,
      0,
      5,
    ]);
    expect(getSortKey({ subscriptions: [], listId: null, partnerMatches: 0, id: 5 })).toEqual([
      false,
      false,
      0,
      0,
      5,
    ]);
  });

  test('later keys win: a list subscriber beats a higher id', () => {
    const low = getSortKey({
      subscriptions: [{ listId: 1, optOut: false }],
      listId: 1,
      partnerMatches: 0,
      id: 1,
    });
    const high = getSortKey({ subscriptions: [], listId: 1, partnerMatches: 0, id: 9 });
    expect(compareTuples(low, high)).toBeGreaterThan(0);
  });
});

describe('_from_partners create values (mailing_contact.py:429-439)', () => {
  test('partner data maps to contact fields', () => {
    expect(
      fromPartnersGetCreateVals({
        id: 4,
        name: 'Child',
        email: 'c@x.com',
        emailNormalized: 'c@x.com',
        countryId: false,
        parentId: 9,
        parentName: 'Company',
        parentCountryId: 7,
        categoryIds: [1, 2],
      }),
    ).toEqual({
      company_name: 'Company',
      country_id: 7,
      email: 'c@x.com',
      email_normalized: 'c@x.com',
      name: 'Child',
      partner_id: 4,
      tag_ids: [1, 2],
    });
  });
});

describe('_compute_mailing_contact_id (res_partner.py:20-42)', () => {
  test('the best candidate wins', () => {
    expect(
      selectBestMailingContact({
        contacts: [
          { id: 1, sortKey: [false, false, 0, 0, 1] },
          { id: 2, sortKey: [false, true, 2, 1, 2] },
        ],
        activeListId: 3,
        subscribingContactIds: new Set([2]),
      }),
    ).toBe(2);
  });

  test('an active list voids a best candidate without a subscription', () => {
    expect(
      selectBestMailingContact({
        contacts: [{ id: 1, sortKey: [false, false, 0, 0, 1] }],
        activeListId: 3,
        subscribingContactIds: new Set(),
      }),
    ).toBeNull();
  });

  test('no contacts gives null', () => {
    expect(
      selectBestMailingContact({
        contacts: [],
        activeListId: null,
        subscribingContactIds: new Set(),
      }),
    ).toBeNull();
  });
});
