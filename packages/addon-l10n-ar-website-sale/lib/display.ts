// Pure port of the two product.template overrides of l10n_ar_website_sale and
// of the website setting they read.
//
// Source: odoo-old/addons/l10n_ar_website_sale/models/product_template.py
// (Odoo 20 @ 67611077d3ee), lines 7-57, models/website.py:7-19 and
// views/res_config_settings_views.xml:9-14.
// The pricelist engine, the request, the product records and the QWeb views
// stay in the caller: these functions decide whether the second price is
// shown and which tax-excluded amount is stored.

import {
  applyTaxesToPrice,
  type ApplyTaxesToPriceInput,
  type TaxLike,
  type WebsiteTaxDisplay,
} from './taxes';

/** `website.company_id.country_code` and the two settings both overrides read. */
export interface ArPriceDisplayContext {
  readonly companyCountryCode: string | null;
  readonly showBothPrices: boolean;
  readonly taxDisplay: WebsiteTaxDisplay;
}

/**
 * `_compute_l10n_ar_website_sale_show_both_prices` (website.py:14-19): the
 * setting defaults to true when the company's fiscal country is Argentina.
 * Note it reads `account_fiscal_country_id`, unlike the overrides below.
 */
export function computeShowBothPrices(fiscalCountryCode: string | null): boolean {
  return fiscalCountryCode === 'AR';
}

/**
 * The settings view's visibility (`res_config_settings_views.xml:10`):
 * `invisible="country_code != 'AR' or show_line_subtotals_tax_selection != 'tax_included'"`,
 * read as the condition that shows the option.
 */
export function showBothPricesSetting(values: {
  readonly countryCode: string | null;
  readonly showLineSubtotalsTaxSelection: string | null;
}): boolean {
  return values.countryCode === 'AR' && values.showLineSubtotalsTaxSelection === 'tax_included';
}

/**
 * The condition shared by both overrides (product_template.py:18-23 and
 * :42-47): the website's company is Argentine, the setting is on, and the
 * website displays tax-included prices.
 */
export function showsBothPrices(context: ArPriceDisplayContext): boolean {
  return (
    context.companyCountryCode === 'AR' &&
    context.showBothPrices &&
    context.taxDisplay === 'tax_included'
  );
}

/**
 * `t-if='...get("l10n_ar_price_tax_excluded")'` (views/templates.xml:6 and
 * :25): Odoo truthiness, so a zero price hides the line like a missing key.
 */
export function showsTaxExcludedPrice(value: number | null | undefined): boolean {
  return Boolean(value);
}

/** The price-info fields the sales-prices override reads (:25-32). */
export interface TemplatePriceInfo {
  readonly rawPricelistPrice: number;
}

/** `_apply_taxes_to_price` inputs minus the price and display it fixes. */
export type TaxPriceInput = Omit<ApplyTaxesToPriceInput, 'price' | 'taxDisplay'>;

/**
 * `_get_sales_prices` override (product_template.py:7-34): the tax-excluded
 * price stored as `l10n_ar_price_tax_excluded` for the shop list and grid, or
 * undefined when the condition does not hold. Odoo resolves `product_taxes`
 * from the template and `taxes` from the request's fiscal position inside
 * `_apply_taxes_to_price`; here the caller supplies both.
 */
export function templatePriceTaxExcluded(
  priceInfo: TemplatePriceInfo,
  context: ArPriceDisplayContext,
  tax: TaxPriceInput,
): number | undefined {
  if (!showsBothPrices(context)) return undefined;
  return applyTaxesToPrice({
    ...tax,
    price: priceInfo.rawPricelistPrice,
    taxDisplay: 'total_excluded',
  });
}

/** The combination-info fields the override reads (:49-55). */
export interface CombinationPriceInfo {
  readonly rawPricelistPrice: number;
  readonly productTaxes: readonly TaxLike[];
  readonly taxes: readonly TaxLike[];
}

/**
 * `_get_additional_combination_info` override (product_template.py:36-57):
 * the tax-excluded price for the product page, from the combination's own
 * `product_taxes` and mapped `taxes`, or undefined when the condition does
 * not hold.
 */
export function combinationInfoTaxExcluded(
  combinationInfo: CombinationPriceInfo,
  context: ArPriceDisplayContext,
  tax: Omit<TaxPriceInput, 'productTaxes' | 'taxes'>,
): number | undefined {
  if (!showsBothPrices(context)) return undefined;
  return applyTaxesToPrice({
    ...tax,
    price: combinationInfo.rawPricelistPrice,
    productTaxes: combinationInfo.productTaxes,
    taxes: combinationInfo.taxes,
    taxDisplay: 'total_excluded',
  });
}
