import { describe, expect, test } from 'bun:test';

import { computeHasPoll, computeIsBookmarked } from '../index';

// Odoo 20 source: odoo-old/addons/mail/models/mail_message.py:
// _compute_is_bookmarked:414-427 and _compute_has_poll:434-440.

describe('computeIsBookmarked', () => {
  test('the current partner bookmarked the message', () => {
    expect(
      computeIsBookmarked({ bookmarkedPartnerIds: [3, 7], partnerId: 7, partnerActive: true }),
    ).toBe(true);
  });

  test('a bookmark of another partner does not mark the message', () => {
    expect(
      computeIsBookmarked({ bookmarkedPartnerIds: [3], partnerId: 7, partnerActive: true }),
    ).toBe(false);
  });

  test('no bookmarks means not bookmarked', () => {
    expect(
      computeIsBookmarked({ bookmarkedPartnerIds: [], partnerId: 7, partnerActive: true }),
    ).toBe(false);
  });

  test('an archived current partner is never bookmarked', () => {
    // partner.active is checked even though the relation is read with
    // active_test=False.
    expect(
      computeIsBookmarked({ bookmarkedPartnerIds: [7], partnerId: 7, partnerActive: false }),
    ).toBe(false);
  });
});

describe('computeHasPoll', () => {
  test('a started poll makes has_poll true', () => {
    expect(computeHasPoll({ startedPollIds: [1], endedPollIds: [] })).toBe(true);
  });

  test('an ended poll makes has_poll true', () => {
    expect(computeHasPoll({ startedPollIds: [], endedPollIds: [2] })).toBe(true);
  });

  test('both poll relations make has_poll true', () => {
    expect(computeHasPoll({ startedPollIds: [1], endedPollIds: [2] })).toBe(true);
  });

  test('no poll makes has_poll false', () => {
    expect(computeHasPoll({ startedPollIds: [], endedPollIds: [] })).toBe(false);
  });
});
