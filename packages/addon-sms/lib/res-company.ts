// Pure port of the res.company SMS API selection.
// Source: odoo-old/addons/sms/models/res_company.py (pinned 67611077d3ee):
// - _get_sms_api_class :9-11
// Odoo returns the SmsApi class (the IAP implementation, sms_api.py:58). The
// rewrite names the provider instead of a class; constructing the client is
// wiring and is the caller's.

/** The SMS API providers the rewrite knows. */
export type SmsApiProvider = 'iap';

/** The class returned by `_get_sms_api_class` is the IAP implementation. */
export const DEFAULT_SMS_API_PROVIDER: SmsApiProvider = 'iap';

/** `_get_sms_api_class` (res_company.py:9-11): the company's SMS API provider. */
export function getSmsApiProvider(): SmsApiProvider {
  return DEFAULT_SMS_API_PROVIDER;
}
