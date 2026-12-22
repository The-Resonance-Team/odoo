import { describe, expect, test } from 'bun:test';

import { VAT_SIREN_RE, computeHasVat, sirenFromVat } from '@odoo/addon-l10n-gp';

describe('has_vat (odoo/addons/base/models/res_partner.py:942-945)', () => {
  test('a VAT is present unless it is empty or a placeholder', () => {
    expect(computeHasVat(null)).toBe(false);
    expect(computeHasVat(undefined)).toBe(false);
    expect(computeHasVat('')).toBe(false);
    expect(computeHasVat('/')).toBe(false);
    expect(computeHasVat('na')).toBe(false);
    expect(computeHasVat('NA')).toBe(false);
    expect(computeHasVat('FR44732829320')).toBe(true);
    expect(computeHasVat('GP123')).toBe(true);
  });
});

describe('sirenFromVat (l10n_fr/models/res_partner.py:19-23)', () => {
  test('spaces are removed and the nine digits after the VAT key extracted', () => {
    expect(sirenFromVat('FR 44 732829320')).toBe('732829320');
    expect(sirenFromVat('fr44732829320')).toBe('732829320');
    expect(sirenFromVat('FR44 7328 293 20')).toBe('732829320');
  });

  test('a VAT that does not fully match gives null', () => {
    expect(sirenFromVat('FR4473282932')).toBe(null); // only 8 digits
    expect(sirenFromVat('DE44732829320')).toBe(null);
    expect(sirenFromVat('FR44A32829320')).toBe(null); // the 9 digits must be digits
    expect(sirenFromVat('FR44732829320 ')).toBe('732829320'); // spaces are stripped first
    expect(sirenFromVat('FR44732829320\n')).toBe(null); // Python fullmatch, not JS $
    expect(sirenFromVat(null)).toBe(null);
    expect(sirenFromVat('')).toBe(null);
  });

  test('VAT_SIREN_RE is the case-insensitive anchored French pattern', () => {
    // l10n_fr/models/res_partner.py:6
    expect(VAT_SIREN_RE.test('FR44732829320')).toBe(true);
    expect(VAT_SIREN_RE.test('fr44732829320')).toBe(true);
    expect(VAT_SIREN_RE.test('FR44A32829320')).toBe(false);
  });
});
