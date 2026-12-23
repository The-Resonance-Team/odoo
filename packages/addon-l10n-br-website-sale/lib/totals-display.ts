/**
 * Order-total display decisions of Odoo 20's `l10n_br_website_sale`.
 *
 * The addon has no Python model code: `__init__.py` imports nothing and the
 * only behavior is two view inheritances that append classes to `website_sale`
 * rows (views/templates.xml:4-16). The pure part of that is the per-row
 * decision ported here; loading the XML, QWeb rendering and the inherited base
 * templates stay out of scope.
 */

/**
 * ISO code Odoo compares the website company's country code with
 * (views/templates.xml:6, 9 and 14). `website.company_id.country_code` is a
 * char, `False` when the company has no country.
 */
export const BRAZIL_COUNTRY_CODE = 'BR';

/** Bootstrap class that hides a row (views/templates.xml:6 and 14). */
export const HIDDEN_CLASS = 'd-none';

/** Bootstrap class that draws the order total's top border (views/templates.xml:9). */
export const ORDER_TOTAL_BORDER_CLASS = 'border-top';

/** A `country_code` value: a string, or Odoo's `False` when unset. */
export type CountryCode = string | false | null | undefined;

/** Template inherited by the addon (views/templates.xml:4 and 12). */
export type WebsiteSaleTotalTemplate = 'website_sale.total' | 'website_sale.order_tax_lines';

/** `name` of the targeted `<tr>` inside the inherited template (views/templates.xml:5, 8 and 13). */
export type WebsiteSaleTotalRow = 'o_order_total_untaxed' | 'o_order_total' | 'o_order_total_taxes';

/** Evaluated `t-attf-class` `add` value for one row, with separator " ". */
export interface WebsiteSaleTotalRowDecision {
  readonly template: WebsiteSaleTotalTemplate;
  readonly row: WebsiteSaleTotalRow;
  /**
   * Value Odoo appends to the row's existing class attribute: `d-none`,
   * `border-top`, or the empty string when the expression yields nothing.
   */
  readonly classAdd: string;
}

/**
 * The three class additions of views/templates.xml:4-16, in document order.
 *
 * Odoo evaluates `website.company_id.country_code == 'BR'` (lines 6 and 14)
 * and `!= 'BR'` (line 9) as Python string comparisons: a missing country
 * (`False`) or any other code is not Brazil, and the comparison is
 * case-sensitive. The returned `classAdd` is that expression's value, which
 * the view engine appends to the row's class with a space separator.
 */
export function websiteSaleTotalRowDecisions(
  countryCode: CountryCode,
): readonly WebsiteSaleTotalRowDecision[] {
  const isBrazil = countryCode === BRAZIL_COUNTRY_CODE;
  return [
    {
      template: 'website_sale.total',
      row: 'o_order_total_untaxed',
      classAdd: isBrazil ? HIDDEN_CLASS : '',
    },
    {
      template: 'website_sale.total',
      row: 'o_order_total',
      classAdd: isBrazil ? '' : ORDER_TOTAL_BORDER_CLASS,
    },
    {
      template: 'website_sale.order_tax_lines',
      row: 'o_order_total_taxes',
      classAdd: isBrazil ? HIDDEN_CLASS : '',
    },
  ];
}
