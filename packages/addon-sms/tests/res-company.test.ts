import { describe, expect, test } from 'bun:test';

import { DEFAULT_SMS_API_PROVIDER, getSmsApiProvider } from '../index';

// Odoo 20 source: odoo-old/addons/sms/models/res_company.py:9-11.
// Odoo tests: addons/sms/tests/ has no res.company test; the case derives
// from the source. Odoo returns the SmsApi class (the IAP implementation,
// sms_api.py:58); the port names the provider.

describe('getSmsApiProvider (_get_sms_api_class, res_company.py:9-11)', () => {
  test('the company SMS API is the IAP provider', () => {
    expect(getSmsApiProvider()).toBe('iap');
    expect(DEFAULT_SMS_API_PROVIDER).toBe('iap');
  });
});
