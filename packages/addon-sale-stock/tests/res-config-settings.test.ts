// Odoo 20 source: odoo-old/addons/sale_stock/models/res_config_settings.py.
import { describe, expect, test } from 'bun:test';

import { onchangeUseSecurityLead } from '../index';

describe('onchangeUseSecurityLead (_onchange_use_security_lead, res_config_settings.py:21-23)', () => {
  test('turning the security lead off resets it to zero', () => {
    expect(onchangeUseSecurityLead(false, 3)).toBe(0);
  });

  test('turning it on keeps the lead', () => {
    expect(onchangeUseSecurityLead(true, 3)).toBe(3);
    expect(onchangeUseSecurityLead(true, 0)).toBe(0);
  });
});
