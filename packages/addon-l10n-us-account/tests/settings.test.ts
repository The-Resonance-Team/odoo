import { describe, expect, test } from 'bun:test';

import {
  US_DIRECT_DEPOSIT_DEFAULT,
  US_DIRECT_DEPOSIT_MODULE,
  usDirectDepositSettingVisible,
} from '@odoo/addon-l10n-us-account';

describe('U.S. Direct Deposit setting (res_config_settings.py, views)', () => {
  test('names the module, defaults to off and shows only in the US', () => {
    expect(US_DIRECT_DEPOSIT_MODULE).toBe('l10n_us_direct_deposit');
    expect(US_DIRECT_DEPOSIT_DEFAULT).toBe(false);
    expect(usDirectDepositSettingVisible('US')).toBe(true);
    expect(usDirectDepositSettingVisible('VN')).toBe(false);
    expect(usDirectDepositSettingVisible(null)).toBe(false);
  });
});
