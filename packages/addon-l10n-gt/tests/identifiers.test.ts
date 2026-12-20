import { describe, expect, test } from 'bun:test';

import {
  GT_ADDITIONAL_IDENTIFIERS_METADATA,
  GtError,
  gtPortalAdditionalIdentifiersWhitelist,
  mergeGtAdditionalIdentifiersMetadata,
} from '@odoo/addon-l10n-gt';

describe('GT_ADDITIONAL_IDENTIFIERS_METADATA (partner_identifiers.py:25-34)', () => {
  test('pins the GT_CUI entry', () => {
    const entry = GT_ADDITIONAL_IDENTIFIERS_METADATA.GT_CUI;
    expect(entry.label).toBe('CUI');
    expect(entry.help).toBe('Guatemalan unique identification code.');
    expect(entry.placeholder).toBe('1234567890101');
    expect(entry.category).toBe('CN');
    expect(entry.countries).toEqual(['GT']);
    expect(Object.keys(GT_ADDITIONAL_IDENTIFIERS_METADATA)).toEqual(['GT_CUI']);
  });

  test('the validation function normalizes and rejects like validateGtCui', () => {
    const validate = GT_ADDITIONAL_IDENTIFIERS_METADATA.GT_CUI.validationFunction;
    expect(validate('1234-5678 90101')).toBe('1234567890101');
    expect(() => validate('1234567800101')).toThrow(GtError);
  });
});

describe('mergeGtAdditionalIdentifiersMetadata (res_partner.py:10-12)', () => {
  test('overrides GT_CUI wholesale and keeps every other base entry', () => {
    const base = {
      GT_CUI: { label: 'base CUI', sequence: 1 },
      FR_CN: { label: 'CNI', sequence: 2 },
      OTHER: { label: 'Other', sequence: 100 },
    };
    const merged = mergeGtAdditionalIdentifiersMetadata(base);
    // {**super(), **GT}: the whole GT_CUI value is replaced, not merged.
    expect(merged.GT_CUI).toEqual(GT_ADDITIONAL_IDENTIFIERS_METADATA.GT_CUI);
    expect(merged.GT_CUI).not.toHaveProperty('sequence');
    expect(merged.FR_CN).toEqual(base.FR_CN);
    expect(merged.OTHER).toEqual(base.OTHER);
  });

  test('does not mutate the base map', () => {
    const base: Record<string, unknown> = { GT_CUI: { label: 'base CUI' } };
    mergeGtAdditionalIdentifiersMetadata(base);
    expect(base.GT_CUI).toEqual({ label: 'base CUI' });
  });
});

describe('gtPortalAdditionalIdentifiersWhitelist (res_partner.py:14-19)', () => {
  test('adds GT_CUI only when both the company fiscal country and the address country are GT', () => {
    expect([
      ...gtPortalAdditionalIdentifiersWhitelist(new Set(), {
        companyFiscalCountryCode: 'GT',
        countryCode: 'GT',
      }),
    ]).toEqual(['GT_CUI']);
  });

  test('keeps the base whitelist untouched in every other case', () => {
    const base = new Set(['FR_CN']);
    for (const input of [
      { companyFiscalCountryCode: 'GT', countryCode: 'FR' },
      { companyFiscalCountryCode: 'FR', countryCode: 'GT' },
      { companyFiscalCountryCode: null, countryCode: 'GT' },
      { companyFiscalCountryCode: 'GT', countryCode: null },
      {},
    ]) {
      expect([...gtPortalAdditionalIdentifiersWhitelist(base, input)]).toEqual(['FR_CN']);
    }
  });

  test('returns a new set and leaves the argument untouched', () => {
    const base = new Set(['FR_CN']);
    const result = gtPortalAdditionalIdentifiersWhitelist(base, {
      companyFiscalCountryCode: 'GT',
      countryCode: 'GT',
    });
    expect(result).not.toBe(base);
    expect([...base]).toEqual(['FR_CN']);
    expect([...result].sort()).toEqual(['FR_CN', 'GT_CUI']);
  });
});
