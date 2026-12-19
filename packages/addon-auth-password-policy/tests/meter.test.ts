import { describe, expect, test } from 'bun:test';

import { classifyPasswordStrength, normalizePolicyLimits, passwordMeterTitle } from '../index';

// Odoo 20 source: odoo-old/addons/auth_password_policy/static/src/password_meter.js
//   passwordStrengthParams :21-33, title :35-40.
// The addon has no test suite, so every expected value below is derived by
// hand from that source.

describe('classifyPasswordStrength', () => {
  test('the bands are inclusive of their upper limit', () => {
    expect(classifyPasswordStrength(0)).toEqual({ className: 'text-danger', text: 'Weak' });
    expect(classifyPasswordStrength(0.5)).toEqual({ className: 'text-danger', text: 'Weak' });
    expect(classifyPasswordStrength(0.500001)).toEqual({
      className: 'text-warning',
      text: 'Medium',
    });
    expect(classifyPasswordStrength(0.99)).toEqual({ className: 'text-warning', text: 'Medium' });
    expect(classifyPasswordStrength(0.990001)).toEqual({
      className: 'text-success',
      text: 'Strong',
    });
    expect(classifyPasswordStrength(1)).toEqual({ className: 'text-success', text: 'Strong' });
  });

  test('a score above the meter range throws', () => {
    expect(() => classifyPasswordStrength(1.5)).toThrow(RangeError);
  });
});

describe('passwordMeterTitle', () => {
  const hint =
    '\n\nHint: to increase password strength, increase length, use multiple words, and use non-letter characters.';

  test('a default policy says no requirements', () => {
    expect(passwordMeterTitle(normalizePolicyLimits())).toBe(`Required: no requirements${hint}`);
  });

  test('the requirement summary is included', () => {
    expect(passwordMeterTitle(normalizePolicyLimits({ minlength: 8 }))).toBe(
      `Required: at least 8 characters${hint}`,
    );
    expect(passwordMeterTitle(normalizePolicyLimits({ minlength: 16, minwords: 2 }))).toBe(
      `Required: at least 16 characters, at least 2 words${hint}`,
    );
  });
});
