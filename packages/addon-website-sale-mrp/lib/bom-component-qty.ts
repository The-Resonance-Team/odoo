// Pure port of Odoo 20 sale.order.line._get_bom_component_qty.
// Source: odoo-old/addons/sale_mrp/models/sale_order_line.py:77-98.
//
// The ORM is the caller's: the kit BoM, the phantom sub-BoMs, the product UoMs
// and the line-skipping predicate arrive as plain values, and Odoo's
// recordset-keyed dict becomes a Map keyed by product id. Explosion itself is
// @odoo/addon-mrp's explodeBom (mrp.bom.explode, mrp_bom.py:455-510).

import { explodeBom, type BomLineRef, type BomRef } from '@odoo/addon-mrp';
import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

export interface BomComponentQtyInput {
  /** sale.order.line.product_id.id, the kit product. */
  readonly productId: bigint;
  /** sale.order.line.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** The kit's mrp.bom. */
  readonly bom: BomRef;
  /** decimal.precision('Product Unit'), used by every UoM conversion. */
  readonly uomDigits: number;
  /** product.product.uom_id per component id. */
  readonly productUomByProduct: ReadonlyMap<bigint, UnitOfMeasure>;
  /**
   * mrp.bom._bom_find(products, company_id, bom_type='phantom'): product id ->
   * its phantom BoM. A product without an entry is a consumed component.
   */
  readonly phantomBomsByProduct?: ReadonlyMap<bigint, BomRef>;
  /** mrp.bom.line._skip_bom_line(current_product, never_attribute_values). */
  readonly shouldSkipLine?: (line: BomLineRef, currentProductId: bigint) => boolean;
}

/** One Odoo components[product] entry: quantity in the product's own UoM. */
export interface BomComponentQty {
  readonly qty: number;
  readonly uomId: bigint;
}

function requireProductUom(
  uoms: ReadonlyMap<bigint, UnitOfMeasure>,
  productId: bigint,
): UnitOfMeasure {
  const uom = uoms.get(productId);
  if (uom === undefined) {
    throw new Error(`product ${productId} has no UoM in productUomByProduct`);
  }
  return uom;
}

/**
 * _get_bom_component_qty (sale_order_line.py:77-98): convert one kit unit to
 * the BoM UoM (HALF-UP), explode the BoM for the line product, then aggregate
 * every flattened line per component, converting each line to that component's
 * product UoM (UP rounding) and keeping the first-seen UoM as the reference.
 */
export function getBomComponentQty(
  input: BomComponentQtyInput,
): ReadonlyMap<bigint, BomComponentQty> {
  const bomQuantity = computeQuantity(input.productUom, 1, input.bom.uom, {
    digits: input.uomDigits,
    roundingMethod: 'HALF-UP',
  });
  const explosion = explodeBom({
    bom: input.bom,
    productId: input.productId,
    quantity: bomQuantity,
    uomDigits: input.uomDigits,
    phantomBomsByProduct: input.phantomBomsByProduct,
    shouldSkipLine: input.shouldSkipLine,
  });

  // Odoo stores {'qty', 'uom': uom id}; the resolved UoM is kept instead and
  // only its id is exposed, so the stored unit is reused without a second map.
  const components = new Map<bigint, { qty: number; uom: UnitOfMeasure }>();
  for (const done of explosion.lines) {
    const productId = done.line.productId;
    const uom = done.line.uom;
    let qty = done.qty;
    const stored = components.get(productId);
    if (stored !== undefined) {
      // Odoo tests components.get(product, False); a stored dict is always
      // truthy, even when its qty is zero.
      if (uom.id !== stored.uom.id) {
        qty = computeQuantity(uom, qty, stored.uom, { digits: input.uomDigits });
      }
      components.set(productId, { qty: stored.qty + qty, uom: stored.uom });
    } else {
      // To be in the UoM reference of the product.
      const toUom = requireProductUom(input.productUomByProduct, productId);
      if (uom.id !== toUom.id) {
        qty = computeQuantity(uom, qty, toUom, { digits: input.uomDigits });
      }
      components.set(productId, { qty, uom: toUom });
    }
  }
  return new Map(
    [...components].map(([productId, value]) => [
      productId,
      { qty: value.qty, uomId: value.uom.id },
    ]),
  );
}
