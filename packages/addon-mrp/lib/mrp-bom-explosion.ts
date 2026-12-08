// Pure port of Odoo 20 mrp.bom.explode and mrp.bom._get_exploded_bom_data.
// Source: odoo-old/addons/mrp/models/mrp_bom.py:455-529.
// The ORM is the caller's: _bom_find (phantom BoMs only) and _skip_bom_line
// arrive as inputs, and the recordsets Odoo returns become plain values.

import { computeQuantity, roundProductUnit } from '@odoo/addon-uom';

import type { BomLineRef, BomRef } from './production-move';

export interface BomExplosionInput {
  /** The BoM to explode (Odoo's self). */
  readonly bom: BomRef;
  /** The product explode(product, quantity) is called for. */
  readonly productId: bigint;
  /**
   * The quantity multiplier Odoo's explode receives. Callers convert the
   * production quantity to the BoM UoM and divide by bom.productQty
   * themselves (mrp_production.py:657); explode does not scale by it.
   */
  readonly quantity: number;
  /** decimal.precision('Product Unit'). */
  readonly uomDigits: number;
  /**
   * mrp.bom._bom_find(products, picking_type, company_id, bom_type='phantom'):
   * product id -> its phantom BoM. A product without an entry has no BoM, so
   * its line is a consumed component. Normal BoMs never explode.
   */
  readonly phantomBomsByProduct?: ReadonlyMap<bigint, BomRef>;
  /** mrp.bom.line._skip_bom_line(current_product, never_attribute_values). */
  readonly shouldSkipLine?: (line: BomLineRef, currentProductId: bigint) => boolean;
}

/** One Odoo boms_done entry: (bom, _prepare_bom_done_values(...)). */
export interface BomExplosionBom {
  readonly bomId: bigint;
  /** The quantity in the BoM UoM, converted without rounding. */
  readonly qty: number;
  /** The product the explosion context was for. */
  readonly productId: bigint;
  /** The quantity passed to explode, unchanged. */
  readonly originalQty: number;
  /** The BoM line that brought this BoM in; null for the root BoM. */
  readonly parentLineId: bigint | null;
}

/** One Odoo lines_done entry: (bom_line, _prepare_line_done_values(...)). */
export interface BomExplosionLine {
  readonly line: BomLineRef;
  /** The line quantity in the line UoM, rounded UP at the Product Unit precision. */
  readonly qty: number;
  /** The product the explosion context was for. */
  readonly productId: bigint;
  readonly originalQty: number;
  /** The phantom BoM line above this line; null at the top level. */
  readonly parentLineId: bigint | null;
}

export interface BomExplosion {
  /** Root first, then every exploded phantom BoM in depth-first order. */
  readonly boms: BomExplosionBom[];
  /** The flattened components in Odoo's depth-first order. */
  readonly lines: BomExplosionLine[];
}

interface QueuedLine {
  readonly line: BomLineRef;
  readonly currentProductId: bigint;
  readonly currentQty: number;
  readonly parentLineId: bigint | null;
  /** Phantom BoM ids on this branch, for cycle rejection. */
  readonly bomPath: readonly bigint[];
}

/**
 * explode (mrp_bom.py:455-510): walk the BoM depth-first. A component whose
 * product has a phantom BoM (a kit) is replaced by that BoM's lines, with the
 * quantity divided by the phantom batch size and converted to its UoM; every
 * other line is a flattened component, rounded UP in its own UoM.
 *
 * Odoo prevents phantom cycles when a BoM is written (_check_bom_cycle, ported
 * as findBomCycle). This pure port has no database constraint, so it rejects a
 * repeated phantom BoM on the same branch instead of looping forever.
 */
export function explodeBom(input: BomExplosionInput): BomExplosion {
  const boms: BomExplosionBom[] = [
    {
      bomId: input.bom.id,
      qty: input.quantity,
      productId: input.productId,
      originalQty: input.quantity,
      parentLineId: null,
    },
  ];
  const lines: BomExplosionLine[] = [];
  const queue: QueuedLine[] = input.bom.lines.map((line) => ({
    line,
    currentProductId: input.productId,
    currentQty: input.quantity,
    parentLineId: null,
    bomPath: [input.bom.id],
  }));

  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) break;
    if (input.shouldSkipLine?.(current.line, current.currentProductId)) continue;

    const lineQuantity = current.currentQty * current.line.productQty;
    const phantomBom = input.phantomBomsByProduct?.get(current.line.productId);
    if (phantomBom === undefined) {
      // We round up here because the user expects that if he has to consume a
      // little more, the whole UOM unit should be consumed.
      lines.push({
        line: current.line,
        qty: roundProductUnit(lineQuantity, input.uomDigits, 'UP'),
        productId: current.currentProductId,
        originalQty: input.quantity,
        parentLineId: current.parentLineId,
      });
      continue;
    }

    if (current.bomPath.includes(phantomBom.id)) {
      throw new Error(
        `BoM explosion cycle detected: ${[...current.bomPath, phantomBom.id].join(' -> ')}`,
      );
    }
    if (phantomBom.productQty === 0) {
      throw new Error('float division by zero: BoM batch size is zero');
    }
    const convertedQty = computeQuantity(
      current.line.uom,
      lineQuantity / phantomBom.productQty,
      phantomBom.uom,
      { round: false },
    );
    queue.unshift(
      ...phantomBom.lines.map((line) => ({
        line,
        currentProductId: current.line.productId,
        currentQty: convertedQty,
        parentLineId: current.line.id,
        bomPath: [...current.bomPath, phantomBom.id],
      })),
    );
    boms.push({
      bomId: phantomBom.id,
      qty: convertedQty,
      productId: current.currentProductId,
      originalQty: input.quantity,
      parentLineId: current.line.id,
    });
  }

  return { boms, lines };
}
