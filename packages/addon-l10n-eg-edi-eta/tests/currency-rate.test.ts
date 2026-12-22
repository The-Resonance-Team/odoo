import { describe, expect, test } from 'bun:test';

import { etaCurrencyRateWarning } from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/addons/l10n_eg_edi_eta/models/res_currency_rate.py:8-23
// (Odoo 20 @ 67611077d3ee).
describe('etaCurrencyRateWarning (res_currency_rate.py:11-23)', () => {
  test('only an Egyptian company is warned', () => {
    expect(
      etaCurrencyRateWarning({
        fiscalCountryCode: 'US',
        currencyName: 'AED',
        inverseCompanyRate: 5.047561234,
      }),
    ).toBeNull();
  });

  test('a rate within five decimals is fine', () => {
    expect(
      etaCurrencyRateWarning({
        fiscalCountryCode: 'EG',
        currencyName: 'AED',
        inverseCompanyRate: 5.04756,
      }),
    ).toBeNull();
  });

  test('a finer rate warns with the ETA message', () => {
    expect(
      etaCurrencyRateWarning({
        fiscalCountryCode: 'EG',
        currencyName: 'AED',
        inverseCompanyRate: 5.047561234,
      }),
    ).toEqual({
      title: 'Warning for AED',
      message:
        'Please make sure that the EGP per unit is within 5 decimal accuracy.\n' +
        'Higher decimal accuracy might lead to inconsistency with the ETA invoicing portal!',
    });
  });
});
