// Pure port of sale_mrp's _get_bom_component_qty.
// Source: odoo-old/addons/sale_mrp/models/sale_order_line.py:86-103.
// The ORM BoM explosion is a callback (explodeBom in addon-mrp); product UoMs
// are caller-resolved.

import { computeQuantity } from '@odoo/addon-uom';
import type { UnitOfMeasure } from '@odoo/addon-uom';

/** One exploded component line, in its BoM line UoM. */
export interface BomComponentLine {
  readonly productId: bigint;
  readonly uom: UnitOfMeasure;
  readonly qty: number;
}

/** A component total in the product UoM. */
export interface ComponentQuantity {
  readonly qty: number;
  readonly uom: UnitOfMeasure;
}

export interface BomComponentInput {
  /** line.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** bom.uom_id. */
  readonly bomUom: UnitOfMeasure;
  /** 'Product Unit' decimal precision. */
  readonly uomDigits: number;
  /** bom.explode(product, bomQuantity); the caller converts one product unit to the BoM UoM first. */
  readonly explode: (bomQuantity: number) => readonly BomComponentLine[];
  /** product id -> product.product.uom_id. */
  readonly productUomByProduct: ReadonlyMap<bigint, UnitOfMeasure>;
}

/**
 * _get_bom_component_qty: the product BoM is exploded for one product unit
 * converted HALF-UP to the BoM UoM, and the component quantities are summed per
 * product in that product's UoM.
 */
export function computeBomComponentQty(
  input: BomComponentInput,
): ReadonlyMap<bigint, ComponentQuantity> {
  const bomQuantity = computeQuantity(input.productUom, 1, input.bomUom, {
    digits: input.uomDigits,
    roundingMethod: 'HALF-UP',
  });
  const components = new Map<bigint, ComponentQuantity>();
  for (const line of input.explode(bomQuantity)) {
    const existing = components.get(line.productId);
    if (existing !== undefined) {
      const qty =
        line.uom.id === existing.uom.id
          ? line.qty
          : computeQuantity(line.uom, line.qty, existing.uom, { digits: input.uomDigits });
      components.set(line.productId, { qty: existing.qty + qty, uom: existing.uom });
      continue;
    }
    const productUom = input.productUomByProduct.get(line.productId);
    if (productUom === undefined) {
      throw new Error('Unknown product UoM for product ' + line.productId);
    }
    const qty =
      line.uom.id === productUom.id
        ? line.qty
        : computeQuantity(line.uom, line.qty, productUom, { digits: input.uomDigits });
    components.set(line.productId, { qty, uom: productUom });
  }
  return components;
}
