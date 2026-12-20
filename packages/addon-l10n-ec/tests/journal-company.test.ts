import { describe, expect, test } from 'bun:test';

import {
  ecEmissionAddressDomain,
  ecLocalizationUseDocuments,
  ecRequireEmission,
} from '@odoo/addon-l10n-ec';

describe('journal require emission (account_journal.py:22-26)', () => {
  const facts = { type: 'sale', countryCode: 'EC', useDocuments: true };

  test('is true only for an Ecuadorian sale journal using documents', () => {
    expect(ecRequireEmission(facts)).toBe(true);
    expect(ecRequireEmission({ ...facts, type: 'purchase' })).toBe(false);
    expect(ecRequireEmission({ ...facts, countryCode: 'PE' })).toBe(false);
    expect(ecRequireEmission({ ...facts, useDocuments: false })).toBe(false);
  });
});

describe('emission address domain (account_journal.py:15-20)', () => {
  test('is the company partner or one of its non-contact children', () => {
    expect(ecEmissionAddressDomain(7)).toEqual([
      '|',
      ['id', '=', 7],
      '&',
      ['id', 'child_of', 7],
      ['type', '!=', 'contact'],
    ]);
  });
});

describe('localization uses documents (res_company.py:8-10)', () => {
  test('is true for the EC chart or fiscal country, or when the base says so', () => {
    expect(ecLocalizationUseDocuments({ chartTemplate: 'ec', fiscalCountryCode: 'PE' })).toBe(true);
    expect(ecLocalizationUseDocuments({ chartTemplate: 'pe', fiscalCountryCode: 'EC' })).toBe(true);
    expect(ecLocalizationUseDocuments({ chartTemplate: 'pe', fiscalCountryCode: 'PE' }, true)).toBe(
      true,
    );
    expect(ecLocalizationUseDocuments({ chartTemplate: 'pe', fiscalCountryCode: 'PE' })).toBe(
      false,
    );
  });
});
