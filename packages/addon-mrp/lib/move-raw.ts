// Pure port of Odoo 20 mrp.production raw move generation.
// Source: odoo-old/addons/mrp/models/mrp_production.py
//   _compute_move_raw_ids :851-874
//   _get_moves_raw_values :1454-1473
//   _get_move_raw_values  :1475-1504
//   _get_origin           :1506-1511
// and mrp.bom.explode (odoo-old/addons/mrp/models/mrp_bom.py:455-509) for the
// one-level, non-phantom subset.
//
// The ORM one2many command application is not ported: the plan is the net
// effect of the assignments. Attribute-value filtering (_skip_bom_line,
// _skip_for_no_variant) is a caller predicate because product variant
// attributes are outside this slice.

import { computeQuantity, roundProductUnit, type UnitOfMeasure } from '@odoo/addon-uom';

import {
  getProductionMoveOrigin,
  type BomLineRef,
  type BomRef,
  type ProductionMoveRefs,
} from './production-move';

export interface ExplodedBomLine {
  readonly bomLine: BomLineRef;
  /** The line quantity in the line UoM, rounded UP at the Product Unit precision. */
  readonly qty: number;
  /** The parent line for a sub-BoM line; null at the top level. */
  readonly parentLine: BomLineRef | null;
}

export interface ExplodeBomLinesInput {
  readonly bom: BomRef;
  /** production.uom_id. */
  readonly uom: UnitOfMeasure;
  /** production.product_qty. */
  readonly productQty: number;
  /** decimal.precision('Product Unit'). */
  readonly uomDigits: number;
  /** mrp.bom.line._skip_bom_line(production.product_id, ...). */
  readonly shouldSkipLine?: (line: BomLineRef) => boolean;
}

/**
 * The one-level, non-phantom subset of mrp.bom.explode
 * (mrp_bom.py:455-509): the factor is the production quantity converted to the
 * BoM UoM without rounding, divided by the BoM batch size; each line quantity
 * is the factor times the line quantity, rounded UP at the Product Unit
 * precision. Phantom sub-BoMs recurse in Odoo and are not ported.
 */
export function explodeBomLines(input: ExplodeBomLinesInput): ExplodedBomLine[] {
  if (input.bom.productQty === 0) {
    throw new Error('float division by zero: BoM batch size is zero');
  }
  const factor =
    computeQuantity(input.uom, input.productQty, input.bom.uom, { round: false }) /
    input.bom.productQty;

  const lines: ExplodedBomLine[] = [];
  for (const bomLine of input.bom.lines) {
    if (input.shouldSkipLine?.(bomLine)) continue;
    if (bomLine.childBomId !== null && bomLine.childBomType === 'phantom') {
      throw new Error('phantom BoM explosion is not ported');
    }
    const qty = roundProductUnit(factor * bomLine.productQty, input.uomDigits, 'UP');
    lines.push({ bomLine, qty, parentLine: null });
  }
  return lines;
}

export interface MoveRawValues {
  readonly sequence: number;
  readonly date: Date;
  readonly dateDeadline: Date;
  readonly bomLineId: bigint | null;
  readonly pickingTypeId: bigint | null;
  readonly productId: bigint;
  readonly productUomQty: number;
  readonly uomId: bigint;
  readonly locationId: bigint | null;
  readonly locationDestId: bigint | null;
  readonly rawMaterialProductionId: bigint | null;
  readonly productionGroupId: bigint | null;
  readonly companyId: bigint | null;
  readonly operationId: bigint | null;
  readonly procureMethod: 'make_to_stock';
  readonly origin: string;
  readonly state: 'draft';
  readonly warehouseId: bigint | null;
  readonly referenceIds: readonly bigint[];
  readonly propagateCancel: boolean;
}

export interface MoveRawValuesInput {
  readonly production: ProductionMoveRefs;
  /** bom_line.sequence, or null for a manual line (Odoo defaults to 10). */
  readonly sequence: number | null;
  readonly bomLineId: bigint | null;
  readonly productId: bigint;
  readonly productUomQty: number;
  readonly uomId: bigint;
  readonly operationId: bigint | null;
}

/**
 * _get_move_raw_values (mrp_production.py:1475-1504): the component move
 * values from the production reference fields and one BoM line.
 */
export function getMoveRawValues(input: MoveRawValuesInput): MoveRawValues {
  return {
    sequence: input.sequence ?? 10,
    date: input.production.dateStart,
    dateDeadline: input.production.dateStart,
    bomLineId: input.bomLineId,
    pickingTypeId: input.production.pickingTypeId,
    productId: input.productId,
    productUomQty: input.productUomQty,
    uomId: input.uomId,
    locationId: input.production.locationSrcId,
    locationDestId: input.production.productionLocationId,
    rawMaterialProductionId: input.production.id,
    productionGroupId: input.production.productionGroupId,
    companyId: input.production.companyId,
    operationId: input.operationId,
    procureMethod: 'make_to_stock',
    origin: getProductionMoveOrigin(input.production),
    state: 'draft',
    warehouseId: input.production.sourceWarehouseId,
    referenceIds: input.production.referenceIds,
    propagateCancel: input.production.propagateCancel,
  };
}

export interface MovesRawValuesInput {
  readonly production: ProductionMoveRefs;
  readonly bom: BomRef;
  /** production.uom_id. */
  readonly uom: UnitOfMeasure;
  readonly productQty: number;
  /** decimal.precision('Product Unit'). */
  readonly uomDigits: number;
  readonly shouldSkipLine?: (line: BomLineRef) => boolean;
}

/**
 * _get_moves_raw_values (mrp_production.py:1454-1473): explode the BoM for the
 * production quantity and build one component move per non-phantom,
 * consumable line; the operation is the line's, else the parent line's.
 */
export function getMovesRawValues(input: MovesRawValuesInput): MoveRawValues[] {
  const exploded = explodeBomLines({
    bom: input.bom,
    uom: input.uom,
    productQty: input.productQty,
    uomDigits: input.uomDigits,
    shouldSkipLine: input.shouldSkipLine,
  });

  const moves: MoveRawValues[] = [];
  for (const { bomLine, qty, parentLine } of exploded) {
    if (
      (bomLine.childBomId !== null && bomLine.childBomType === 'phantom') ||
      bomLine.productType !== 'consu'
    ) {
      continue;
    }
    moves.push(
      getMoveRawValues({
        production: input.production,
        sequence: bomLine.sequence,
        bomLineId: bomLine.id,
        productId: bomLine.productId,
        productUomQty: qty,
        uomId: bomLine.uom.id,
        operationId: bomLine.operationId ?? parentLine?.operationId ?? null,
      }),
    );
  }
  return moves;
}

export interface ExistingRawMove {
  readonly id: bigint;
  /** move.bom_line_id, or null for a manual move. */
  readonly bomLineId: bigint | null;
  /** move.bom_line_id.bom_id, or null. */
  readonly bomId: bigint | null;
  /** move.bom_line_id._skip_bom_line(production.product_id, ...). Defaults to false. */
  readonly skipped?: boolean;
}

export interface MoveRawPlanInput {
  readonly state: string;
  /** env.context skip_compute_move_raw_ids. */
  readonly skipCompute?: boolean;
  readonly production: ProductionMoveRefs;
  readonly bom: BomRef | null;
  /** production._origin.product_id, or null. */
  readonly originProductId: bigint | null;
  readonly productId: bigint | null;
  readonly productQty: number;
  /** production.uom_id. */
  readonly uom: UnitOfMeasure;
  /** decimal.precision('Product Unit'). */
  readonly uomDigits: number;
  readonly existingMoves: readonly ExistingRawMove[];
  readonly shouldSkipLine?: (line: BomLineRef) => boolean;
}

export interface MoveRawUpdate {
  readonly moveId: bigint;
  readonly values: MoveRawValues;
}

export interface MoveRawPlan {
  /** Manual (non-BoM-line) moves that stay linked. */
  readonly keepManualMoveIds: readonly bigint[];
  readonly create: readonly MoveRawValues[];
  readonly update: readonly MoveRawUpdate[];
  /** Existing BoM-line moves that end up removed. */
  readonly removeMoveIds: readonly bigint[];
}

/**
 * _compute_move_raw_ids (mrp_production.py:851-874) for a draft production:
 * manual moves stay, and the moves of the current BoM are created or updated
 * by BoM line. BoM-line moves that the current BoM no longer generates are
 * removed (Odoo issues Command.clear() when a line no longer matches, and
 * Command.delete() when there is no BoM, product or quantity). The intermediate
 * one2many assignments are summarized as their net effect.
 */
export function planMoveRawIds(input: MoveRawPlanInput): MoveRawPlan {
  const unchanged: MoveRawPlan = {
    keepManualMoveIds: [],
    create: [],
    update: [],
    removeMoveIds: [],
  };
  if (input.skipCompute || input.state !== 'draft') return unchanged;

  const keepManualMoveIds = input.existingMoves
    .filter((move) => move.bomLineId === null)
    .map((move) => move.id);
  const bomLineMoves = input.existingMoves.filter((move) => move.bomLineId !== null);

  if (input.bom && input.productId !== null && input.productQty > 0) {
    const values = getMovesRawValues({
      production: input.production,
      bom: input.bom,
      uom: input.uom,
      productQty: input.productQty,
      uomDigits: input.uomDigits,
      shouldSkipLine: input.shouldSkipLine,
    });
    // A move of another BoM or a skipped line is not reused: Odoo's clear
    // removes it before the current BoM lines are rebuilt.
    const reusableByBomLine = new Map<bigint, bigint>();
    for (const move of bomLineMoves) {
      if (move.skipped === true || move.bomId !== input.bom.id) continue;
      reusableByBomLine.set(move.bomLineId as bigint, move.id);
    }
    const create: MoveRawValues[] = [];
    const update: MoveRawUpdate[] = [];
    const reusedMoveIds = new Set<bigint>();
    for (const moveValues of values) {
      if (moveValues.bomLineId === null) continue;
      const existingId = reusableByBomLine.get(moveValues.bomLineId);
      if (existingId === undefined) {
        create.push(moveValues);
      } else {
        update.push({ moveId: existingId, values: moveValues });
        reusedMoveIds.add(existingId);
      }
    }
    const removeMoveIds = bomLineMoves
      .filter((move) => !reusedMoveIds.has(move.id))
      .map((move) => move.id);
    return { keepManualMoveIds, create, update, removeMoveIds };
  }

  return {
    keepManualMoveIds,
    create: [],
    update: [],
    removeMoveIds: bomLineMoves.map((move) => move.id),
  };
}
