// Pure port of the DIN 5008 sale unit-price spans.
//
// Source: odoo-old/addons/sale/report/ir_actions_report_templates.xml:334-348
// and odoo-old/addons/l10n_din5008_sale/report/din5008_sale_templates.xml:132-138
// (Odoo 20). The float/monetary widget output stays in the caller.

/** A currency record reduced to the identity the options carry. */
export interface CurrencyRef {
  readonly id: number;
}

/**
 * Odoo's monetary options for the unit-price spans
 * (din5008_sale_templates.xml:133-137): `{"widget": "monetary",
 * "display_currency": line.currency_id}`. The line currency, not the order
 * currency, is displayed.
 */
export interface MonetaryOptions<C extends CurrencyRef = CurrencyRef> {
  readonly widget: 'monetary';
  /** Odoo's `display_currency`. */
  readonly displayCurrency: C;
}

/** Build the monetary options of a unit-price span for the line currency. */
export function unitPriceMonetaryOptions<C extends CurrencyRef>(currency: C): MonetaryOptions<C> {
  return { widget: 'monetary', displayCurrency: currency };
}

/** Which unit-price span of a sale line renders. */
export type UnitPriceSpan = 'price-unit' | 'discounted';

export interface UnitPriceInput {
  /** `line.price_unit`. */
  readonly priceUnit: number;
  /** `line.discount`; null is Odoo False, which compares as 0. */
  readonly discount?: number | null;
  /** `collapse_prices`: the report hides every unit price. */
  readonly collapsePrices?: boolean;
}

export interface UnitPricePlan {
  /** The span that renders, or null when the report collapses prices. */
  readonly span: UnitPriceSpan | null;
  /** The numeric value the span shows, before widget formatting. */
  readonly value: number | null;
}

/**
 * The span choice of a unit-price cell
 * (sale/report/ir_actions_report_templates.xml:334-348): a negative discount
 * renders the discounted unit price `(1 - discount / 100.0) * price_unit`
 * through `t-out`, otherwise the plain `price_unit` through `t-field`; with
 * collapsed prices neither span renders. The l10n_din5008_sale override
 * (din5008_sale_templates.xml:132-138) only attaches the monetary options
 * above to both spans.
 */
export function unitPricePlan(input: UnitPriceInput): UnitPricePlan {
  if (input.collapsePrices) {
    return { span: null, value: null };
  }
  const discount = input.discount ?? 0;
  if (discount < 0) {
    return { span: 'discounted', value: (1 - discount / 100.0) * input.priceUnit };
  }
  return { span: 'price-unit', value: input.priceUnit };
}
