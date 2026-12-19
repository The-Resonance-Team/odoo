import { describe, expect, test } from 'bun:test';

import { describePolicy, normalizePolicyLimits, scorePassword } from '../index';

// Odoo 20 source: odoo-old/addons/auth_password_policy/static/src/password_policy.js
//   ConcretePolicy constructor :18-23, toString :24-36, score :38-70.
// The addon has no test suite, so every expected value below is derived by
// hand from that source.

describe('normalizePolicyLimits', () => {
  test('an empty input disables every rule', () => {
    expect(normalizePolicyLimits()).toEqual({ minlength: 0, minwords: 0, minclasses: 0 });
    expect(normalizePolicyLimits({})).toEqual({ minlength: 0, minwords: 0, minclasses: 0 });
  });

  test('given limits are kept', () => {
    expect(normalizePolicyLimits({ minlength: 8 })).toEqual({
      minlength: 8,
      minwords: 0,
      minclasses: 0,
    });
  });

  test('falsy limits fall back to 0', () => {
    // `value || 0`: NaN and 0 both disable the rule.
    expect(normalizePolicyLimits({ minlength: Number.NaN, minwords: 2, minclasses: 0 })).toEqual({
      minlength: 0,
      minwords: 2,
      minclasses: 0,
    });
  });

  test('a negative limit is kept, as `||` only replaces falsy values', () => {
    expect(normalizePolicyLimits({ minlength: -5 })).toEqual({
      minlength: -5,
      minwords: 0,
      minclasses: 0,
    });
  });
});

describe('describePolicy', () => {
  test('a default policy has no description', () => {
    expect(describePolicy(normalizePolicyLimits())).toBe('');
  });

  test('a limit of 1 or less is not described', () => {
    expect(describePolicy({ minlength: 1, minwords: 0, minclasses: 1 })).toBe('');
  });

  test('requirements are listed in length, words, classes order', () => {
    expect(describePolicy({ minlength: 8, minwords: 0, minclasses: 0 })).toBe(
      'at least 8 characters',
    );
    expect(describePolicy({ minlength: 16, minwords: 2, minclasses: 0 })).toBe(
      'at least 16 characters, at least 2 words',
    );
    expect(describePolicy({ minlength: 0, minwords: 2, minclasses: 3 })).toBe(
      'at least 2 words, at least 3 character classes',
    );
  });
});

describe('scorePassword', () => {
  test('an empty password scores 0', () => {
    expect(scorePassword('', normalizePolicyLimits({ minlength: 8 }))).toBe(0);
  });

  test('the length ratio is clamped to 1', () => {
    const limits = normalizePolicyLimits({ minlength: 8 });
    expect(scorePassword('abcd', limits)).toBe(0.5);
    expect(scorePassword('abcdefgh', limits)).toBe(1);
    expect(scorePassword('abcdefghij', limits)).toBe(1);
  });

  test('a zero minimum length does not lower the score', () => {
    // 3 / 0 is Infinity, clamped to 1.
    expect(scorePassword('abc', normalizePolicyLimits({ minlength: 0 }))).toBe(1);
  });

  test('word runs are ASCII letters and digits, excluding underscore', () => {
    const limits = normalizePolicyLimits({ minwords: 2 });
    expect(scorePassword('hello world', limits)).toBe(1);
    expect(scorePassword('hello', limits)).toBe(0.5);
    // "foo_bar" has two word runs ("foo" and "bar"): _ is not a word character.
    expect(scorePassword('foo_bar', limits)).toBe(1);
    // A non-ASCII letter is not a JS \w character: there is no word at all.
    expect(scorePassword('éé', limits)).toBe(0);
  });

  test('classes count lowercase, uppercase, digit and other', () => {
    expect(scorePassword('abc', normalizePolicyLimits({ minclasses: 3 }))).toBeCloseTo(1 / 3, 10);
    expect(scorePassword('aB1', normalizePolicyLimits({ minclasses: 3 }))).toBe(1);
    expect(scorePassword('aB1!', normalizePolicyLimits({ minclasses: 3 }))).toBe(1);
    expect(scorePassword('ABC123', normalizePolicyLimits({ minclasses: 4 }))).toBe(0.5);
  });

  test('the score is the product of the three ratios', () => {
    const limits = normalizePolicyLimits({ minlength: 8, minwords: 2, minclasses: 2 });
    // length 5/8, words 1/2, classes 1/2.
    expect(scorePassword('hello', limits)).toBe(0.15625);
  });
});
