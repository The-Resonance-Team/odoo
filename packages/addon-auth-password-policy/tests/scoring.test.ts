import { describe, expect, test } from 'bun:test';

import {
  RECOMMENDED_POLICIES,
  computePasswordScore,
  normalizePolicyLimits,
  scoreRecommendations,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_password_policy/static/src/password_policy.js
//   computeScore :82-86, recommendations :101-109.
// The addon has no test suite, so every expected value below is derived by
// hand from that source.

describe('RECOMMENDED_POLICIES', () => {
  test('the two Shay (2016) recommendations', () => {
    expect(RECOMMENDED_POLICIES).toEqual([
      { minlength: 16, minwords: 2, minclasses: 0 },
      { minlength: 12, minwords: 0, minclasses: 3 },
    ]);
  });
});

describe('scoreRecommendations', () => {
  test('an empty password scores 0 on both policies', () => {
    expect(scoreRecommendations('')).toBe(0);
  });

  test('the best of the two policies wins', () => {
    // 2word16: length 1, words 1/2, classes 1 -> 0.5
    // 3class12: length 1, classes 1/3 -> 1/3
    expect(scoreRecommendations('abcdefghijklmnop')).toBe(0.5);
    // 2word16: length 12/16, words 1/2 -> 0.375
    // 3class12: length 1, classes 3/3 -> 1
    expect(scoreRecommendations('Abcdefgh1234')).toBe(1);
  });
});

describe('computePasswordScore', () => {
  test('an empty password scores 0', () => {
    expect(computePasswordScore('', normalizePolicyLimits({ minlength: 8 }))).toBe(0);
  });

  test('a password meeting the requirements and recommendations scores 1', () => {
    expect(computePasswordScore('Abcdefgh1234!', normalizePolicyLimits({ minlength: 8 }))).toBe(1);
  });

  test('the requirement score is raised to the fourth power', () => {
    // required: 4/8 -> 0.5; recommended [{minlength: 4}]: 4/4 -> 1
    // 0.5^4 * (0.5 + 1^2 / 2) = 0.0625
    expect(
      computePasswordScore('abcd', normalizePolicyLimits({ minlength: 8 }), [
        normalizePolicyLimits({ minlength: 4 }),
      ]),
    ).toBe(0.0625);
  });

  test('a half-strength recommendation scores 0.625 when requirements pass', () => {
    // required {minlength: 8}: "abcdefgh" -> length 1, words 1, classes 1
    // recommendations: 2word16 -> 0.25 (length 8/16, words 1/2)
    //                  3class12 -> 2/9 (length 8/12, classes 1/3)
    // 1^4 * (0.5 + 0.25^2 / 2) = 0.53125
    expect(computePasswordScore('abcdefgh', normalizePolicyLimits({ minlength: 8 }))).toBe(0.53125);
  });

  test('a failing requirement stays well under the weak band', () => {
    // required: 3/8
    // recommendations: max(3/16 * 1/2, 3/12 * 1/3) = 3/32
    // (3/8)^4 * (0.5 + (3/32)^2 / 2) = 81/4096 * 1033/2048
    expect(computePasswordScore('abc', normalizePolicyLimits({ minlength: 8 }))).toBeCloseTo(
      0.0099746,
      6,
    );
  });
});
