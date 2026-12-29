// Pure port of Odoo 20 sale_gelato_stock/models/sale_order_line.py.
// Prevents creating pickings for Gelato products by excluding Gelato-backed
// sale order lines from stock-rule launch.

/**
 * Minimal line shape for the stock-rule launch decision.
 * `product.gelatoProductUid` mirrors Odoo's `product_id.gelato_product_uid`
 * (a Char field set by sale_gelato on Gelato-synchronized products).
 */
export type StockRuleLaunchLine = {
  product:
    | {
        gelatoProductUid?: string | null | false;
      }
    | null
    | undefined;
};

/**
 * Odoo: `line.product_id.gelato_product_uid` truthy means the line is backed
 * by a Gelato product. An empty string/false/null product means not Gelato.
 */
export function isGelatoProductLine(line: StockRuleLaunchLine): boolean {
  const uid = line.product?.gelatoProductUid;
  return typeof uid === 'string' && uid.length > 0;
}

/**
 * Odoo: `_action_launch_stock_rule` filters out Gelato lines before calling
 * the sale_stock super, so no pickings/stock moves are created for them.
 */
export function selectStockRuleLaunchLines<T extends StockRuleLaunchLine>(
  lines: readonly T[],
): T[] {
  return lines.filter((line) => !isGelatoProductLine(line));
}
