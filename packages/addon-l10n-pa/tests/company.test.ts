import { describe, expect, test } from 'bun:test';

import { paLocalizationUseDocuments } from '@odoo/addon-l10n-pa';

// Source: odoo-old/addons/l10n_pa/models/res_company.py:12-15.

describe('paLocalizationUseDocuments', () => {
  const base = { chartTemplate: null, fiscalCountryCode: null, superValue: false };

  test('a Panama chart uses documents', () => {
    expect(paLocalizationUseDocuments({ ...base, chartTemplate: 'pa' })).toBe(true);
  });

  test('a Panama fiscal country uses documents', () => {
    expect(paLocalizationUseDocuments({ ...base, fiscalCountryCode: 'PA' })).toBe(true);
  });

  test('the base decision is kept', () => {
    expect(paLocalizationUseDocuments({ ...base, superValue: true })).toBe(true);
  });

  test('another chart and country without the base decision does not', () => {
    expect(
      paLocalizationUseDocuments({
        chartTemplate: 'us',
        fiscalCountryCode: 'US',
        superValue: false,
      }),
    ).toBe(false);
  });

  test('the comparisons are exact', () => {
    expect(paLocalizationUseDocuments({ ...base, chartTemplate: 'panama' })).toBe(false);
    expect(paLocalizationUseDocuments({ ...base, fiscalCountryCode: 'pa' })).toBe(false);
  });
});
