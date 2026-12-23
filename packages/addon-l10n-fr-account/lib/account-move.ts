import { isFranceCountryCode } from './countries';

/**
 * `account.move` decisions of l10n_fr_account, following Odoo 20.
 * Source: odoo-old/addons/l10n_fr_account/models/account_move.py:7-29.
 */

/**
 * `_compute_l10n_fr_is_company_french` (:19-22): the move's country code is
 * France or a DOM-TOM code. The compute compares against the company's
 * `_get_france_country_codes`; the company recordset only supplies that list.
 */
export function isCompanyFrench(countryCode: string | null | undefined): boolean {
  return isFranceCountryCode(countryCode);
}

/**
 * `_compute_show_delivery_date` (:24-29): after the account compute, every
 * French move sets `show_delivery_date = is_sale_document()`; other countries
 * keep the base value.
 */
export function showDeliveryDate(input: {
  readonly countryCode: string | null | undefined;
  readonly isSaleDocument: boolean;
  readonly baseValue: boolean;
}): boolean {
  return input.countryCode === 'FR' ? input.isSaleDocument : input.baseValue;
}

/**
 * `_get_view` (:9-17): on the form view of a company whose country is France
 * (or DOM-TOM), the `groups` attribute of the first
 * `field[@name='partner_shipping_id']` is removed. Returns whether the caller
 * must remove it.
 */
export function removesShippingFieldGroups(input: {
  readonly viewType: string;
  readonly companyCountryCode: string | null | undefined;
  readonly hasShippingField: boolean;
}): boolean {
  return (
    input.viewType === 'form' &&
    isFranceCountryCode(input.companyCountryCode) &&
    input.hasShippingField
  );
}
