// Pure port of Odoo 20 sale.order._get_unavailable_quantity_from_kits.
// Source: odoo-old/addons/website_sale_mrp/models/sale_order.py:11-60.
//
// The method computes how much of a product's availability is already consumed
// by kit order lines that do not name it directly: a kit's components are
// reserved by other kit lines, and for a kit product the availability is
// recomputed from its components' free quantities. Everything arrives as
// plain values: the ORM (is_kits, free_qty, _bom_find) is the caller's, and
// product ids replace recordsets.

import { explodeBom, type BomLineRef, type BomRef } from '@odoo/addon-mrp';
import { computeQuantity, isZeroProductUnit, type UnitOfMeasure } from '@odoo/addon-uom';

import { getBomComponentQty } from './bom-component-qty';

export interface KitProductRef {
  /** product.id. */
  readonly id: bigint;
  /** product.is_kits (mrp _compute_is_kits, product.py:142-158). */
  readonly isKit: boolean;
  /** product.uom_id. */
  readonly uom: UnitOfMeasure;
  /** product.sudo().free_qty, in the product UoM. */
  readonly freeQty: number;
}

/** One sale.order.line as plain values. */
export interface KitOrderLineRef {
  /** line.product_id.id. */
  readonly productId: bigint;
  /** line.product_id.is_kits. */
  readonly isKit: boolean;
  /** line.product_uom_qty. */
  readonly productUomQty: number;
  /** The phantom BoM found for the line product, or null when it is not a kit. */
  readonly kitBom: BomRef | null;
}

export interface UnavailableQuantityFromKitsInput {
  readonly product: KitProductRef;
  /**
   * mrp.bom._bom_find(product, company_id, bom_type='phantom')[product].
   * Null behaves like Odoo's empty recordset: no sub-lines, no components.
   */
  readonly kitBom: BomRef | null;
  /** sale.order.order_line. */
  readonly orderLines: readonly KitOrderLineRef[];
  /** Phantom BoMs for nested kits, as in explodeBom. */
  readonly phantomBomsByProduct?: ReadonlyMap<bigint, BomRef>;
  /** product.product.uom_id per product id. */
  readonly productUomByProduct: ReadonlyMap<bigint, UnitOfMeasure>;
  /** product.product.is_storable per product id; absent means not storable. */
  readonly isStorableByProduct: ReadonlyMap<bigint, boolean>;
  /** product.free_qty per component id; absent means 0 free stock. */
  readonly freeQtyByProduct: ReadonlyMap<bigint, number>;
  /** decimal.precision('Product Unit'). */
  readonly uomDigits: number;
  /** mrp.bom.line._skip_bom_line(current_product, never_attribute_values). */
  readonly shouldSkipLine?: (line: BomLineRef, currentProductId: bigint) => boolean;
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

/** sum(self.order_line.filtered(product_id == component).mapped('product_uom_qty')). */
function sumOrderedQty(lines: readonly KitOrderLineRef[], productId: bigint): number {
  let total = 0;
  for (const line of lines) {
    if (line.productId === productId) total += line.productUomQty;
  }
  return total;
}

/**
 * Python's float floor division (sale_order.py:58): floor(a / b), not
 * truncation, so a negative ratio rounds down. A zero divisor raises like
 * ZeroDivisionError.
 */
function floorDiv(dividend: number, divisor: number): number {
  if (divisor === 0) {
    throw new Error('float division by zero: quantity per kit is zero');
  }
  return Math.floor(dividend / divisor);
}

/**
 * _get_unavailable_quantity_from_kits (website_sale_mrp sale_order.py:11-60).
 *
 * A kit product first collects, from its exploded BoM, every storable
 * component with a non-zero quantity: the ordered quantity of that component
 * and how many of it one kit needs. Every other kit line in the order then
 * adds the components it consumes, both to the direct unavailable quantity of
 * the product and to those component tallies. For a kit product the maximum
 * buildable kit count is finally the minimum over components of
 * floor((component free qty - unavailable) / qty per kit), and the difference
 * to the kit's own free quantity is added to the result.
 */
export function getUnavailableQuantityFromKits(input: UnavailableQuantityFromKitsInput): number {
  const { product } = input;
  let unavailableQty = 0;
  let unavailableComponentQties: Map<bigint, number> | null = null;
  let qtyPerKit: Map<bigint, number> | null = null;

  if (product.isKit) {
    // Explode the kit to fetch the set of relevant components to track.
    unavailableComponentQties = new Map();
    qtyPerKit = new Map();
    if (input.kitBom !== null) {
      const explosion = explodeBom({
        bom: input.kitBom,
        productId: product.id,
        quantity: 1.0,
        uomDigits: input.uomDigits,
        phantomBomsByProduct: input.phantomBomsByProduct,
        shouldSkipLine: input.shouldSkipLine,
      });
      for (const done of explosion.lines) {
        const componentId = done.line.productId;
        if (input.isStorableByProduct.get(componentId) !== true) {
          // Relevant only for storable components.
          continue;
        }
        if (isZeroProductUnit(done.qty, input.uomDigits)) {
          // BoMs allow optional components with a zero quantity; skip them to
          // avoid a division by zero.
          continue;
        }
        unavailableComponentQties.set(componentId, sumOrderedQty(input.orderLines, componentId));
        const componentUom = requireProductUom(input.productUomByProduct, componentId);
        const uomQtyPerKit = done.qty / done.originalQty;
        const converted = computeQuantity(
          done.line.uom,
          uomQtyPerKit / input.kitBom.productQty,
          componentUom,
          { round: false },
        );
        qtyPerKit.set(componentId, (qtyPerKit.get(componentId) ?? 0) + converted);
      }
    }
  }

  for (const line of input.orderLines) {
    if (!line.isKit || line.productId === product.id) {
      continue;
    }
    // Other kit lines might influence the availability of the product.
    if (line.kitBom === null) {
      throw new Error(`kit order line ${line.productId} has no phantom BoM`);
    }
    const componentQties = getBomComponentQty({
      productId: line.productId,
      productUom: requireProductUom(input.productUomByProduct, line.productId),
      bom: line.kitBom,
      uomDigits: input.uomDigits,
      productUomByProduct: input.productUomByProduct,
      phantomBomsByProduct: input.phantomBomsByProduct,
      shouldSkipLine: input.shouldSkipLine,
    });
    const share = line.productUomQty / line.kitBom.productQty;
    unavailableQty += (componentQties.get(product.id)?.qty ?? 0) * share;
    if (product.isKit && unavailableComponentQties !== null) {
      // The availability of the kit's components can be influenced by other kits.
      for (const componentId of unavailableComponentQties.keys()) {
        const consumed = (componentQties.get(componentId)?.qty ?? 0) * share;
        unavailableComponentQties.set(
          componentId,
          (unavailableComponentQties.get(componentId) ?? 0) + consumed,
        );
      }
    }
  }

  if (product.isKit && unavailableComponentQties !== null && qtyPerKit !== null) {
    // Recompute availability based on the availability of the components.
    const freeQty = product.freeQty;
    let maxFreeKitQty = freeQty;
    for (const [componentId, unavailableComponentQty] of unavailableComponentQties) {
      const componentFreeQty = input.freeQtyByProduct.get(componentId) ?? 0;
      const perKit = qtyPerKit.get(componentId) ?? 0;
      maxFreeKitQty = Math.min(
        maxFreeKitQty,
        floorDiv(componentFreeQty - unavailableComponentQty, perKit),
      );
    }
    unavailableQty += freeQty - maxFreeKitQty;
  }
  return unavailableQty;
}
