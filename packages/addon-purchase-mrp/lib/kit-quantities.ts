// Pure ports of the purchase_mrp kit quantity helpers.
// Source: odoo-old/addons/purchase_mrp/models/purchase.py:59-70,125-130.
// The delegated stock.move._compute_kit_quantities lives in
// odoo-old/addons/mrp/models/stock_move.py:601-662; addon-mrp does not expose
// it yet, so its algorithm is ported here and marked as a seam in the ledger.
// Moves are plain facts; _is_incoming/_is_outgoing are resolved by the caller.

import { explodeBom, type BomLineRef, type BomRef } from '@odoo/addon-mrp';
import {
  computeQuantity,
  isZeroProductUnit,
  roundProductUnit,
  type UnitOfMeasure,
} from '@odoo/addon-uom';

export interface KitMoveFacts {
  readonly id: bigint;
  /** move.bom_line_id, or null. */
  readonly bomLineId: bigint | null;
  readonly state: string;
  readonly picked: boolean;
  /** move.quantity, in move.uom. */
  readonly quantity: number;
  /** move.product_qty, in move.uom. */
  readonly productQty: number;
  readonly uom: UnitOfMeasure;
  readonly productId: bigint;
  readonly productUom: UnitOfMeasure;
  readonly locationDestUsage: string;
  /** stock.move._is_incoming(). */
  readonly isIncoming: boolean;
  /** stock.move._is_outgoing(). */
  readonly isOutgoing: boolean;
  readonly originReturnedMoveId: bigint | null;
  readonly toRefund: boolean;
  /** move.move_orig_ids ids, to keep only the final moves of a chain. */
  readonly moveOrigIds: readonly bigint[];
}

export interface KitQuantityFilters {
  readonly includeIncoming?: (move: KitMoveFacts) => boolean;
  readonly includeOutgoing?: (move: KitMoveFacts) => boolean;
}

/** The filters of _compute_kit_quantities_from_moves (purchase.py:64-69). */
export const PURCHASE_KIT_FILTERS: KitQuantityFilters = {
  includeIncoming: (move) =>
    move.isIncoming && (move.originReturnedMoveId === null || move.toRefund),
  includeOutgoing: (move) => move.isOutgoing && move.toRefund,
};

/** The filters of _get_move_dests_initial_demand (purchase.py:127-129). */
export const MOVE_DESTS_KIT_FILTERS: KitQuantityFilters = {
  includeIncoming: () => true,
  includeOutgoing: () => false,
};

export type ResolveProductUom = (productId: bigint) => UnitOfMeasure;

export interface KitQuantitiesInput {
  /** The moves considered (already filtered by the caller when Odoo filters). */
  readonly moves: readonly KitMoveFacts[];
  /** The kit product (explode's product). */
  readonly productId: bigint;
  /** The quantity passed to _compute_kit_quantities, in the kit BoM UoM. */
  readonly kitQty: number;
  readonly kitBom: BomRef;
  /** mrp.bom._bom_find(..., bom_type='phantom'): product id -> phantom BoM. */
  readonly phantomBomsByProduct: ReadonlyMap<bigint, BomRef>;
  /** decimal.precision('Product Unit'). */
  readonly productUnitDigits: number;
  readonly filters?: KitQuantityFilters;
  /** mrp.bom.line._skip_bom_line(current_product, never_attribute_values). */
  readonly shouldSkipLine?: (line: BomLineRef, currentProductId: bigint) => boolean;
  /** product.product uom_id by product id, for the exploded components. */
  readonly resolveProductUom: ResolveProductUom;
}

/** get_qty (stock_move.py:611-614): a picked move counts its real quantity. */
function getQty(move: KitMoveFacts, productUnitDigits: number): number {
  if (move.picked) {
    return computeQuantity(move.uom, move.quantity, move.productUom, {
      digits: productUnitDigits,
      roundingMethod: 'HALF-UP',
    });
  }
  return move.productQty;
}

/** The final moves of a chain: moves that are not the origin of another one. */
function finalMoves(moves: readonly KitMoveFacts[]): KitMoveFacts[] {
  const originIds = new Set(moves.flatMap((move) => move.moveOrigIds));
  return moves.filter((move) => !originIds.has(move.id));
}

/**
 * _compute_kit_quantities (stock_move.py:601-662): for every exploded component
 * the processed quantity over the quantity needed per kit gives a ratio; the
 * kit quantity is the floor of the lowest ratio. A component with no move
 * yields zero, and a service or optional (zero quantity) line is skipped.
 */
export function computeKitQuantities(input: KitQuantitiesInput): number {
  const filters = input.filters ?? PURCHASE_KIT_FILTERS;
  if (input.kitBom.productQty === 0) {
    throw new Error('float division by zero: kit BoM batch size is zero');
  }
  const kitQty = input.kitQty / input.kitBom.productQty;
  const explosion = explodeBom({
    bom: input.kitBom,
    productId: input.productId,
    quantity: kitQty,
    uomDigits: input.productUnitDigits,
    phantomBomsByProduct: input.phantomBomsByProduct,
    shouldSkipLine: input.shouldSkipLine,
  });
  const qtyRatios: number[] = [];
  for (const exploded of explosion.lines) {
    const bomLine = exploded.line;
    if (bomLine.productType === 'service') continue;
    if (isZeroProductUnit(exploded.qty, input.productUnitDigits)) continue;
    const bomLineMoves = input.moves.filter((move) => move.bomLineId === bomLine.id);
    if (bomLineMoves.length === 0) return 0;
    const uomQtyPerKit = exploded.qty / exploded.originalQty;
    const qtyPerKit = computeQuantity(
      bomLine.uom,
      uomQtyPerKit / input.kitBom.productQty,
      input.resolveProductUom(bomLine.productId),
      { round: false },
    );
    if (!qtyPerKit) continue;
    const incoming = bomLineMoves.filter((move) => filters.includeIncoming?.(move) ?? false);
    const incomingQty = finalMoves(incoming).reduce(
      (sum, move) => sum + getQty(move, input.productUnitDigits),
      0,
    );
    const outgoing = bomLineMoves.filter((move) => filters.includeOutgoing?.(move) ?? false);
    const outgoingQty = finalMoves(outgoing).reduce(
      (sum, move) => sum + getQty(move, input.productUnitDigits),
      0,
    );
    const qtyProcessed = incomingQty - outgoingQty;
    qtyRatios.push(roundProductUnit(qtyProcessed / qtyPerKit, input.productUnitDigits));
  }
  if (qtyRatios.length === 0) return 0;
  // A partial kit makes no sense: Python's floor division by one.
  return Math.floor(Math.min(...qtyRatios));
}

export interface KitQuantitiesFromMovesInput {
  /** purchase.order.line.move_ids. */
  readonly moves: readonly KitMoveFacts[];
  readonly productId: bigint;
  /** purchase.order.line.product_uom_qty, in lineUom. */
  readonly productUomQty: number;
  /** purchase.order.line.uom_id. */
  readonly lineUom: UnitOfMeasure;
  readonly kitBom: BomRef;
  readonly phantomBomsByProduct: ReadonlyMap<bigint, BomRef>;
  readonly productUnitDigits: number;
  readonly resolveProductUom: ResolveProductUom;
  readonly shouldSkipLine?: (line: BomLineRef, currentProductId: bigint) => boolean;
}

/**
 * _compute_kit_quantities_from_moves (purchase.py:59-70): only done moves not
 * landing in inventory count; the line quantity is converted to the kit BoM UoM
 * (rounded UP at the Product Unit precision) and the kit filters apply.
 */
export function computeKitQuantitiesFromMoves(input: KitQuantitiesFromMovesInput): number {
  const movesToConsider = input.moves.filter(
    (move) => move.state === 'done' && move.locationDestUsage !== 'inventory',
  );
  const orderQty = computeQuantity(input.lineUom, input.productUomQty, input.kitBom.uom, {
    digits: input.productUnitDigits,
  });
  return computeKitQuantities({
    moves: movesToConsider,
    productId: input.productId,
    kitQty: orderQty,
    kitBom: input.kitBom,
    phantomBomsByProduct: input.phantomBomsByProduct,
    productUnitDigits: input.productUnitDigits,
    filters: PURCHASE_KIT_FILTERS,
    shouldSkipLine: input.shouldSkipLine,
    resolveProductUom: input.resolveProductUom,
  });
}

export interface KitMoveDestsInitialDemandInput {
  /** move_dests. */
  readonly moves: readonly KitMoveFacts[];
  readonly productId: bigint;
  /** purchase.order.line.product_qty, in the product UoM. */
  readonly productQty: number;
  /** The phantom BoM found for the product, or null. */
  readonly kitBom: BomRef | null;
  readonly phantomBomsByProduct: ReadonlyMap<bigint, BomRef>;
  readonly productUnitDigits: number;
  readonly resolveProductUom: ResolveProductUom;
}

/**
 * _get_move_dests_initial_demand (purchase.py:125-130): for a kit product the
 * destination moves are valued as kit quantities with all moves incoming and
 * none outgoing. Returns null when there is no kit, so the caller uses the
 * purchase_stock implementation.
 */
export function computeKitMoveDestsInitialDemand(
  input: KitMoveDestsInitialDemandInput,
): number | null {
  if (input.kitBom === null) return null;
  return computeKitQuantities({
    moves: input.moves,
    productId: input.productId,
    kitQty: input.productQty,
    kitBom: input.kitBom,
    phantomBomsByProduct: input.phantomBomsByProduct,
    productUnitDigits: input.productUnitDigits,
    filters: MOVE_DESTS_KIT_FILTERS,
    resolveProductUom: input.resolveProductUom,
  });
}
