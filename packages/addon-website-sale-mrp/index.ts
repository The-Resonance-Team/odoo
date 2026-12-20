// Public entry point: pure ports of Odoo 20 website_sale_mrp behavior.
// The addon's only model method is sale.order._get_unavailable_quantity_from_kits,
// which adjusts a product's website availability for kit order lines; it relies
// on sale_mrp's sale.order.line._get_bom_component_qty. Implementation lives in
// lib/ and is private (packages/README.md). The variant controller, the frontend
// interaction, the ORM computes (is_kits, free_qty, _bom_find) and the assets are
// not ported; docs/diff/website-sale-mrp.md maps every method to ported, gap or
// out of scope.

export type { BomLineRef, BomRef } from '@odoo/addon-mrp';
export type { UnitOfMeasure } from '@odoo/addon-uom';

export type { BomComponentQty, BomComponentQtyInput } from './lib/bom-component-qty';
export { getBomComponentQty } from './lib/bom-component-qty';

export type {
  KitOrderLineRef,
  KitProductRef,
  UnavailableQuantityFromKitsInput,
} from './lib/kit-availability';
export { getUnavailableQuantityFromKits } from './lib/kit-availability';
