import { describe, expect, test } from 'bun:test';

import { EU_COUNTRY_CODES, EU_TAX_MAP, euOssTaxRate, euTaxMapKey } from '../index';

// Odoo source: odoo-old/addons/l10n_eu_oss/models/eu_tax_map.py:13-2409.
// Entry counts per domestic country, transcribed from the Odoo dictionary.
const DOMESTIC_COUNTRY_ENTRY_COUNTS: Readonly<Record<string, number>> = {
  AT: 104,
  BE: 78,
  BG: 52,
  CH: 27,
  CY: 78,
  CZ: 104,
  DE: 52,
  DK: 26,
  EE: 104,
  ES: 78,
  FI: 104,
  FR: 104,
  GB: 27,
  GR: 78,
  HR: 78,
  HU: 78,
  IE: 105,
  IT: 104,
  LT: 78,
  LU: 182,
  LV: 78,
  MT: 78,
  NL: 52,
  PL: 78,
  PT: 78,
  RO: 130,
  SE: 78,
  SI: 78,
  SK: 104,
};

describe('EU_TAX_MAP', () => {
  test('keeps all 2395 Odoo entries', () => {
    expect(EU_TAX_MAP.size).toBe(2395);
  });

  test('keeps the per-country entry counts of the Odoo source', () => {
    const counts: Record<string, number> = {};
    for (const key of EU_TAX_MAP.keys()) {
      const country = key.split('|')[0];
      counts[country] = (counts[country] ?? 0) + 1;
    }
    expect(counts).toEqual(DOMESTIC_COUNTRY_ENTRY_COUNTS);
  });

  test('has the 92 (domestic country, rate) rows of the Odoo source', () => {
    const rows = new Set<string>();
    for (const key of EU_TAX_MAP.keys()) {
      const [country, rate] = key.split('|');
      rows.add(`${country}|${rate}`);
    }
    expect(rows.size).toBe(92);
  });

  test('maps only to EU destination codes', () => {
    for (const key of EU_TAX_MAP.keys()) {
      const destination = key.split('|')[2];
      expect(EU_COUNTRY_CODES.has(destination)).toBe(true);
    }
  });
});

describe('euOssTaxRate', () => {
  // Values transcribed from eu_tax_map.py.
  test('looks up Odoo vectors', () => {
    expect(euOssTaxRate('AT', 4.9, 'IE')).toBe(0);
    expect(euOssTaxRate('AT', 20.0, 'DE')).toBe(19);
    expect(euOssTaxRate('DE', 7.0, 'FR')).toBe(5.5);
    expect(euOssTaxRate('CH', 8.1, 'SK')).toBe(23);
    expect(euOssTaxRate('IE', 13.5, 'IE')).toBe(23);
    expect(euOssTaxRate('EE', 24.0, 'RO')).toBe(19);
    expect(euOssTaxRate('GB', 20.0, 'FR')).toBe(20);
    expect(euOssTaxRate('FR', 2.1, 'DE')).toBe(7);
  });

  test('the integer 20 shares the float key 20.0, as in Python', () => {
    expect(euTaxMapKey('AT', 20, 'DE')).toBe('AT|20.0|DE');
    expect(euOssTaxRate('AT', 20, 'DE')).toBe(euOssTaxRate('AT', 20.0, 'DE'));
  });

  test('a mapped 0% rate is present but falsy', () => {
    expect(euOssTaxRate('AT', 4.9, 'IE')).toBe(0);
  });

  test('unknown country, rate or destination is undefined', () => {
    expect(euOssTaxRate('US', 20, 'DE')).toBeUndefined();
    expect(euOssTaxRate('AT', 99, 'DE')).toBeUndefined();
    expect(euOssTaxRate('AT', 20, 'US')).toBeUndefined();
    expect(euOssTaxRate('AT', 20, 'AT')).toBeUndefined();
  });
});
