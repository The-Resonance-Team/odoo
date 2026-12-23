import { describe, expect, test } from 'bun:test';

import { AR_WITHHOLDING_COMPANY_DEFAULTS } from '@odoo/addon-l10n-ar-withholding';

describe('chart template payload', () => {
  test('the AR base template points the withholding base account at base_tax_account', () => {
    // account_chart_template.py:36-41.
    expect(AR_WITHHOLDING_COMPANY_DEFAULTS).toEqual({
      withholding_tax_base_account_id: 'base_tax_account',
    });
  });
});
