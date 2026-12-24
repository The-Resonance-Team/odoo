import { describe, expect, test } from 'bun:test';

import { SNAILMAIL_COUNTRIES } from '@odoo/addon-snailmail';

// Source: odoo-old/addons/snailmail/country_utils.py:1-255.
describe('SNAILMAIL_COUNTRIES', () => {
  test('maps postal country codes to the English names the letter layout uses', () => {
    expect(SNAILMAIL_COUNTRIES.DE).toBe('Germany');
    expect(SNAILMAIL_COUNTRIES.US).toBe('United States of America');
    expect(SNAILMAIL_COUNTRIES.CH).toBe('Switzerland');
    expect(SNAILMAIL_COUNTRIES.RE).toBe('Réunion');
    expect(SNAILMAIL_COUNTRIES.CI).toBe("Côte d'Ivoire");
    expect(SNAILMAIL_COUNTRIES.XZ).toBe('Kosovo');
  });

  test('keeps every entry of the source dictionary', () => {
    expect(Object.keys(SNAILMAIL_COUNTRIES)).toHaveLength(254);
  });
});
