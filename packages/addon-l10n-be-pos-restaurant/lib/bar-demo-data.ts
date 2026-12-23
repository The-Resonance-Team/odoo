/**
 * Pure port of the Belgian branch of `pos.config._load_bar_demo_data`.
 *
 * Source: l10n_be_pos_restaurant/models/pos_config.py:42-51 (Odoo 20).
 * The `super()` call that loads the bar categories and demo data
 * (pos_restaurant/models/pos_config.py:84-96) stays with the loader; this
 * decides the tax write that follows it.
 */
import type { BePosRefContext } from './refs';
import { chartTemplateRef, isBelgianChartTemplate, recordRef } from './refs';

/** Cocktails category created by the bar scenario (bar_category_data.xml:10-15). */
export const COCKTAILS_CATEGORY_XMLID = 'pos_restaurant.pos_category_cocktails';
/** Chart xmlid of the 21% alcohol/luxury tax (account.tax-be.csv:2). */
export const ALCOHOL_TAX_XMLID = 'tax_alcohol_luxury';

/** `product.template`, reduced to the fields the search and write read. */
export interface BeBarProduct {
  readonly id: number;
  /** `pos_categ_ids`; the search domain tests membership of the cocktails id. */
  readonly posCategIds: readonly number[];
}

/** The decisions of the Belgian bar tax write. */
export interface BeBarDemoTaxPlan {
  /** Products matched by `[('pos_categ_ids', 'in', [cocktails.id])]`. */
  readonly productIds: readonly number[];
  /** `[(6, 0, [tax_alcohol.id])]`: the complete new `taxes_id` set. */
  readonly taxIds: readonly number[];
}

export interface BeBarDemoContext extends BePosRefContext {
  /** `res.company.chart_template`; null when no chart is loaded. */
  readonly chartTemplate: string | null;
}

/**
 * One run of pos_config.py:42-51: only for a Belgian chart, resolve
 * `tax_alcohol_luxury` (raising like `ChartTemplate.ref` when absent), and
 * when the cocktails category exists, replace the taxes of every product
 * whose `pos_categ_ids` contains it by the alcohol tax alone.
 *
 * Returns null when Odoo writes nothing (non-Belgian chart, no cocktails
 * category). Product order is the caller's search order; `product.template`
 * `_order` is not modelled.
 */
export function beBarDemoTaxPlan(
  context: BeBarDemoContext,
  products: readonly BeBarProduct[],
): BeBarDemoTaxPlan | null {
  if (!isBelgianChartTemplate(context.chartTemplate)) return null;
  const taxAlcohol = chartTemplateRef(ALCOHOL_TAX_XMLID, context);
  const cocktails = recordRef(COCKTAILS_CATEGORY_XMLID, context.refs, false);
  if (!cocktails) return null;
  return {
    productIds: products
      .filter((product) => product.posCategIds.includes(cocktails.id))
      .map((product) => product.id),
    taxIds: [taxAlcohol.id],
  };
}
