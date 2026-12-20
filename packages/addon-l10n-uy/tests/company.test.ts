import { describe, expect, test } from 'bun:test';

import { UY_TAX_CATEGORIES, localizationUseDocuments } from '@odoo/addon-l10n-uy';

describe('UY localization decisions', () => {
  test('a company uses documents with the UY chart or a UY fiscal country', () => {
    expect(localizationUseDocuments({ chartTemplate: 'uy', accountFiscalCountryCode: null })).toBe(
      true,
    );
    expect(localizationUseDocuments({ chartTemplate: null, accountFiscalCountryCode: 'UY' })).toBe(
      true,
    );
    expect(localizationUseDocuments({ chartTemplate: 'vn', accountFiscalCountryCode: 'VN' })).toBe(
      false,
    );
    expect(localizationUseDocuments({ chartTemplate: null, accountFiscalCountryCode: null })).toBe(
      false,
    );
  });

  test('the only UY tax category is VAT', () => {
    expect(UY_TAX_CATEGORIES).toEqual([{ value: 'vat', label: 'VAT' }]);
  });
});
