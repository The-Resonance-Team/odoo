import { describe, expect, test } from 'bun:test';

import { localizationUseDocuments } from '@odoo/addon-l10n-pe';

// Ported from odoo-old/addons/l10n_pe/models/res_company.py:9-12
// (Odoo 20 @ 67611077d3ee).

describe('localizationUseDocuments', () => {
  test('the pe chart template uses documents', () => {
    expect(
      localizationUseDocuments({
        chartTemplate: 'pe',
        accountFiscalCountryCode: null,
        superResult: false,
      }),
    ).toBe(true);
  });

  test('a PE fiscal country uses documents', () => {
    expect(
      localizationUseDocuments({
        chartTemplate: null,
        accountFiscalCountryCode: 'PE',
        superResult: false,
      }),
    ).toBe(true);
  });

  test('the base decision is kept', () => {
    expect(
      localizationUseDocuments({
        chartTemplate: 'us',
        accountFiscalCountryCode: 'US',
        superResult: true,
      }),
    ).toBe(true);
    expect(
      localizationUseDocuments({
        chartTemplate: 'us',
        accountFiscalCountryCode: 'US',
        superResult: false,
      }),
    ).toBe(false);
  });
});
