// Pure port of the stock.move extensions in Odoo 20 l10n_in_stock.
// Source: odoo-old/addons/l10n_in_stock/models/stock_move.py:9-23
// (Odoo 20 @ 67611077d3ee).
import { computePrice, type UnitOfMeasure } from '@odoo/addon-uom';

/** The values `_l10n_in_get_product_price_unit` reads from one move. */
export interface ProductPriceUnitInput {
  /**
   * `product_id.with_company(company_id).standard_price`: the company-scoped
   * standard price. Company-dependent storage is ORM state, so the caller
   * resolves it for the move's company before calling.
   */
  readonly standardPrice: number;
  /** `product_id.uom_id`, the unit the standard price is expressed in. */
  readonly productUom: UnitOfMeasure;
  /** `self.uom_id`, the unit the result is expressed in. */
  readonly moveUom: UnitOfMeasure;
}

/**
 * `_l10n_in_get_product_price_unit` (stock_move.py:9-13): convert the product's
 * company-scoped standard price from its own unit of measure to the move's.
 * The conversion is Odoo's `_compute_price` (uom_uom.py:192-199), unrounded:
 * `price * to.factor / self.factor`.
 */
export function computeL10nInPriceUnit(input: ProductPriceUnitInput): number {
  return computePrice(input.standardPrice, input.productUom, input.moveUom);
}

/** `_l10n_in_get_product_tax()` result: taxes plus whether an order supplied them. */
export interface ProductTaxDetails<T> {
  readonly isFromOrder: boolean;
  readonly taxes: readonly T[];
}

/** The product and picking values `_l10n_in_get_product_tax` reads. */
export interface ProductTaxSource<T> {
  /** `self.picking_code`: the picking type's code ('incoming', 'outgoing', 'internal'), or null. */
  readonly pickingCode: string | null;
  /** `product_id.supplier_taxes_id` (a recordset; empty means false). */
  readonly supplierTaxes: readonly T[];
  /** `product_id.taxes_id` */
  readonly taxes: readonly T[];
}

/**
 * `_l10n_in_get_product_tax` (stock_move.py:15-23): an incoming move takes the
 * product's supplier taxes, any other move takes its customer taxes. The Odoo
 * expression is `picking_code == "incoming" and supplier_taxes_id or taxes_id`
 * (:20-21): because Python `and`/`or` return operands, an incoming move with
 * an empty supplier tax recordset still falls back to `taxes_id`.
 * `is_from_order` is always False here (:18); purchase/sale overrides flip it.
 */
export function l10nInProductTaxDetails<T>(source: ProductTaxSource<T>): ProductTaxDetails<T> {
  const isIncoming = source.pickingCode === 'incoming';
  const taxes = isIncoming && source.supplierTaxes.length > 0 ? source.supplierTaxes : source.taxes;
  return { isFromOrder: false, taxes };
}
