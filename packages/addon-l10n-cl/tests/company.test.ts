import { describe, expect, test } from 'bun:test';

import { localizationUseDocuments } from '@odoo/addon-l10n-cl';

describe('_localization_use_documents (l10n_cl/models/res_company.py:12-15)', () => {
  test('the cl chart template or the CL fiscal country forces documents', () => {
    expect(
      localizationUseDocuments({
        chartTemplate: 'cl',
        fiscalCountryCode: 'PE',
        superResult: false,
      }),
    ).toBe(true);
    expect(
      localizationUseDocuments({
        chartTemplate: null,
        fiscalCountryCode: 'CL',
        superResult: false,
      }),
    ).toBe(true);
  });

  test('otherwise the base-module result stands', () => {
    expect(
      localizationUseDocuments({
        chartTemplate: 'pe',
        fiscalCountryCode: 'PE',
        superResult: false,
      }),
    ).toBe(false);
    expect(
      localizationUseDocuments({ chartTemplate: null, fiscalCountryCode: null, superResult: true }),
    ).toBe(true);
  });
});
