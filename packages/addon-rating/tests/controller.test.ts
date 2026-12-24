import { describe, expect, test } from 'bun:test';

import {
  MAPPED_RATES,
  RATING_RATE_NAMES,
  RatingError,
  canPartnerRate,
  checkRatingRate,
  ratingRequestLang,
} from '../index';

// Odoo 20 source: odoo-old/addons/rating/controllers/main.py
//   MAPPED_RATES :19-23, rate check :29-36 and :69-76, partner check :43-49,
//   lang :51 and :84, rate_names :55-59.
// Odoo test: addons/rating/tests/test_controller.py test_controller_rating.

describe('MAPPED_RATES', () => {
  test('maps the 1/5/10 frontend scale to 1/3/5', () => {
    expect(MAPPED_RATES).toEqual({ 1: 1, 5: 3, 10: 5 });
  });
});

describe('RATING_RATE_NAMES', () => {
  test('labels the three rating values', () => {
    expect(RATING_RATE_NAMES).toEqual({ 5: 'Happy', 3: 'Neutral', 1: 'Unhappy' });
  });
});

describe('checkRatingRate', () => {
  test('accepts 1, 3 and 5', () => {
    for (const rate of [1, 3, 5]) expect(() => checkRatingRate(rate)).not.toThrow();
  });

  test('rejects other values with the Odoo message', () => {
    for (const rate of [0, 2, 4, 10]) {
      expect(() => checkRatingRate(rate)).toThrow(RatingError);
    }
    try {
      checkRatingRate(2);
    } catch (error) {
      expect((error as RatingError).code).toBe('incorrect-rate');
      expect((error as RatingError).message).toBe(
        'Incorrect rating: should be 1, 3 or 5 (received 2)',
      );
    }
  });
});

describe('canPartnerRate: the Odoo controller test cases', () => {
  // test_controller_rating details: demo user cannot rate, the rating
  // customer can, anonymous (public) can, and a portal user passes when both
  // sides share the commercial partner.
  test('a signed-in user with a different commercial partner cannot rate', () => {
    expect(
      canPartnerRate({
        isPublic: false,
        userCommercialPartnerId: 10,
        ratingPartnerCommercialPartnerId: 20,
      }),
    ).toBe(false);
  });

  test('the rating customer can rate', () => {
    expect(
      canPartnerRate({
        isPublic: false,
        userCommercialPartnerId: 20,
        ratingPartnerCommercialPartnerId: 20,
      }),
    ).toBe(true);
  });

  test('an anonymous public user can rate', () => {
    expect(
      canPartnerRate({
        isPublic: true,
        userCommercialPartnerId: null,
        ratingPartnerCommercialPartnerId: 20,
      }),
    ).toBe(true);
  });

  test('a portal child contact of the commercial partner can rate', () => {
    expect(
      canPartnerRate({
        isPublic: false,
        userCommercialPartnerId: 20,
        ratingPartnerCommercialPartnerId: 20,
      }),
    ).toBe(true);
  });
});

describe('ratingRequestLang', () => {
  test('prefers the rating partner language', () => {
    expect(ratingRequestLang('fr_FR', 'en_US')).toBe('fr_FR');
    expect(ratingRequestLang(null, 'en_US')).toBe('en_US');
    expect(ratingRequestLang('', 'en_US')).toBe('en_US');
  });
});
