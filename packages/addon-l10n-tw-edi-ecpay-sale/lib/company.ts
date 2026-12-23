import { isEcpayEnabled, type EcpayCompanyConfig } from '@odoo/addon-l10n-tw-edi-ecpay';

/**
 * The res.company values the ECPay sale decisions read: `country_id.code` and
 * the three ECPay credentials behind `_is_ecpay_enabled`.
 */
export interface TwEcpayCompany {
  readonly countryCode?: string | false;
  readonly ecpay: EcpayCompanyConfig;
}

/**
 * l10n_tw_edi_ecpay_sale/models/sale_order.py:81-82 and :86 repeat
 * `company_id.country_id.code == 'TW' and company_id._is_ecpay_enabled()`.
 * The enabled decision is l10n_tw_edi_ecpay/models/res_company.py:14-17,
 * imported from the parent package as `isEcpayEnabled`; the country test is
 * exact string equality and the `sudo()`/recordset is the caller's.
 */
export function isTwEcpayEnabled(company: TwEcpayCompany): boolean {
  return company.countryCode === 'TW' && isEcpayEnabled(company.ecpay);
}
