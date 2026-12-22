import { describe, expect, test } from 'bun:test';

import { L10N_YT_COUNTRY_CODE, l10nYtAppliesToCountry } from '../index';

// Odoo: l10n_yt/__manifest__.py:4 declares ['yt']; ir_module.py:866-875
// upper-cases manifest codes; ir_module.py:405-421 gates auto-install on a
// company country match.

describe('l10n_yt country applicability', () => {
  test('stores Mayotte as the upper-cased code YT', () => {
    expect(L10N_YT_COUNTRY_CODE).toBe('YT');
  });

  test('matches Mayotte case-insensitively like Odoo upper-casing', () => {
    expect(l10nYtAppliesToCountry('YT')).toBe(true);
    expect(l10nYtAppliesToCountry('yt')).toBe(true);
    expect(l10nYtAppliesToCountry('Yt')).toBe(true);
  });

  test('does not match other, padded or missing country codes', () => {
    expect(l10nYtAppliesToCountry('FR')).toBe(false);
    expect(l10nYtAppliesToCountry('Y')).toBe(false);
    expect(l10nYtAppliesToCountry('YT ')).toBe(false);
    expect(l10nYtAppliesToCountry('')).toBe(false);
    expect(l10nYtAppliesToCountry(null)).toBe(false);
    expect(l10nYtAppliesToCountry(undefined)).toBe(false);
  });
});
