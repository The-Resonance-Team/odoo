import { describe, expect, test } from 'bun:test';

import { showIntermediaryBankBic } from '@odoo/addon-l10n-us-account';

describe('showIntermediaryBankBic (res_partner_bank.py:13-16)', () => {
  test('is true only for a US company fiscal country', () => {
    expect(showIntermediaryBankBic('US')).toBe(true);
    expect(showIntermediaryBankBic('VN')).toBe(false);
    expect(showIntermediaryBankBic(null)).toBe(false);
    expect(showIntermediaryBankBic(undefined)).toBe(false);
  });
});
