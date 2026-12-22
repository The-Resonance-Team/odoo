/**
 * ECPay company configuration and API endpoint composition.
 *
 * The fields are storage in Odoo (`res_company.py:9-12`, `res_config_settings.py`
 * related fields); only the enabled decision and the URL are behavior.
 */

export interface EcpayCompanyConfig {
  readonly merchantId?: string | false;
  readonly hashKey?: string | false;
  readonly hashIv?: string | false;
  readonly stagingMode?: boolean;
}

/** l10n_tw_edi_ecpay/utils.py:16-18. */
export const ECPAY_PRODUCTION_URL = 'https://einvoice.ecpay.com.tw/';
export const ECPAY_STAGING_URL = 'https://einvoice-stage.ecpay.com.tw/';
export const ECPAY_TIMEOUT_SECONDS = 20;

/**
 * l10n_tw_edi_ecpay/models/res_company.py:14-17 `_is_ecpay_enabled`: all three
 * credentials are set. The `sudo()` and the recordset are the caller's.
 */
export function isEcpayEnabled(company: EcpayCompanyConfig): boolean {
  return Boolean(company.merchantId && company.hashKey && company.hashIv);
}

/**
 * l10n_tw_edi_ecpay/utils.py:60-65: staging or production host, then the
 * `B2BInvoice`/`B2CInvoice` service path, then the endpoint.
 */
export function ecpayApiUrl(endpoint: string, isB2b: boolean, stagingMode: boolean): string {
  const url = stagingMode ? ECPAY_STAGING_URL : ECPAY_PRODUCTION_URL;
  return url + (isB2b ? 'B2BInvoice' : 'B2CInvoice') + endpoint;
}
