/**
 * ECPay company credentials and the company decisions this addon makes.
 *
 * The fields themselves are storage in Odoo
 * (l10n_tw_edi_ecpay/models/res_company.py:9-12); only `_is_ecpay_enabled`
 * and the fiscal-country test are behavior.
 */

/** The company values the website-sale checks read. */
export interface EcpayCompany {
  readonly merchantId?: string | false;
  readonly hashKey?: string | false;
  readonly hashIv?: string | false;
  /** `account_fiscal_country_id.code`, the country field this addon checks. */
  readonly fiscalCountryCode?: string | false;
}

/**
 * l10n_tw_edi_ecpay/models/res_company.py:14-17 `_is_ecpay_enabled`: all
 * three ECPay credentials are set. The `sudo()` and the recordset are the
 * caller's.
 *
 * The parent addon package `@odoo/addon-l10n-tw-edi-ecpay` owns the same
 * decision; this package is standalone in its wave, so the small decision is
 * repeated here rather than importing the parent.
 */
export function isEcpayEnabled(company: EcpayCompany): boolean {
  return Boolean(company.merchantId && company.hashKey && company.hashIv);
}

/**
 * The address checks repeat
 * `company.account_fiscal_country_id.code == 'TW' and company._is_ecpay_enabled()`
 * (l10n_tw_edi_ecpay_website_sale/controllers/main.py:165, :174, :212). The
 * country test is exact string equality; the recordset and `sudo()` are the
 * caller's.
 */
export function isTwFiscalEcpayEnabled(company: EcpayCompany): boolean {
  return company.fiscalCountryCode === 'TW' && isEcpayEnabled(company);
}
