// Pure port of the stock.move extensions in Odoo 20 l10n_in_sale_stock.
// Source: odoo-old/addons/l10n_in_sale_stock/models/stock_move.py:9-35
// on top of odoo-old/addons/l10n_in_stock/models/stock_move.py:9-23
// (Odoo 20 @ 67611077d3ee).
import { computePrice, type UnitOfMeasure } from '@odoo/addon-uom';
import { convertUnrounded, type RateRow } from '@odoo/pkg-currency';

import { hasPriceIncludedTax, type L10nInTaxRef } from './taxes';

/** A sale order line reduced to the values the price-unit compute reads. */
export interface SaleLinePrice {
  /** `product_uom_qty` */
  readonly productUomQty: number;
  /** `price_total`, taxes included */
  readonly priceTotal: number;
  /** `price_subtotal`, taxes excluded */
  readonly priceSubtotal: number;
  /** `tax_ids` */
  readonly taxes: readonly L10nInTaxRef[];
  /** `product_uom_id` */
  readonly uom: UnitOfMeasure;
  /** `currency_id`, a pkg-currency canonical currency id */
  readonly currency: bigint;
}

export interface ProductPriceUnitInput {
  /** `sale_line_id`; null when the move has no sale order line. */
  readonly saleLine: SaleLinePrice | null;
  /** `self.uom_id` */
  readonly moveUom: UnitOfMeasure;
  /** `self.date` as a canonical YYYY-MM-DD day. */
  readonly date: string;
  /** `sale_line_id.company_id.currency_id` */
  readonly companyCurrency: bigint;
  /** The root company of `sale_line_id.company_id`, for rate selection. */
  readonly rootCompany: bigint;
  /** Currency rates resolved for `rootCompany` around `date`. */
  readonly rateRows: readonly RateRow[];
  /** `super()._l10n_in_get_product_price_unit()` (l10n_in_stock:9-13). */
  readonly basePriceUnit: number;
}

/**
 * `_l10n_in_get_product_price_unit` (stock_move.py:9-26): a move linked to a
 * sale line takes the line's per-unit price, in the move's unit of measure and
 * the company's currency. The line price is `price_total` when any flattened
 * tax is price-included, else `price_subtotal` (:14-17); it is divided by
 * `product_uom_qty`, converted from the line UoM to the move UoM (:19), then
 * converted from the line currency to the company currency at the move date
 * without rounding (:18-24, `round=False`). A zero quantity returns 0.00
 * (:12,25) and no sale line falls back to the base value (:26).
 */
export function computeL10nInPriceUnit(input: ProductPriceUnitInput): number {
  const line = input.saleLine;
  if (!line) return input.basePriceUnit;
  if (line.productUomQty === 0) return 0.0;
  const price = hasPriceIncludedTax(line.taxes) ? line.priceTotal : line.priceSubtotal;
  const pricePerUnit = computePrice(price / line.productUomQty, line.uom, input.moveUom);
  return convertUnrounded(
    pricePerUnit,
    line.currency,
    input.companyCurrency,
    input.rateRows,
    input.rootCompany,
    input.date,
  );
}

/** `_l10n_in_get_product_tax()` result: taxes plus whether an order supplied them. */
export interface ProductTaxDetails<T> {
  readonly isFromOrder: boolean;
  readonly taxes: readonly T[];
}

/**
 * `_l10n_in_get_product_tax` (stock_move.py:28-35): with a sale line the
 * taxes are the line's `tax_ids`, flagged as coming from an order so the
 * e-waybill keeps them unmapped (:30-34). Without one the base result
 * (l10n_in_stock:15-23) is kept. A sale line with no tax still returns
 * `isFromOrder: true`; only a missing sale line uses `base`.
 */
export function l10nInProductTaxes<T>(
  saleLine: { readonly taxes: readonly T[] } | null,
  base: ProductTaxDetails<T>,
): ProductTaxDetails<T> {
  if (saleLine) return { isFromOrder: true, taxes: saleLine.taxes };
  return base;
}
