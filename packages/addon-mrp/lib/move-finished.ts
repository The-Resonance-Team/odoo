// Pure port of Odoo 20 mrp.production finished move generation.
// Source: odoo-old/addons/mrp/models/mrp_production.py
//   _compute_move_finished_ids  :877-912
//   _get_move_finished_values   :1389-1414
//   _get_moves_finished_values  :1416-1432
//   _create_update_move_finished :1434-1452
//
// The ORM one2many command application is not ported: the plan is the net
// effect of the assignments. Byproduct attribute filtering (_skip_byproduct_line)
// is a caller predicate because product variant attributes are outside this
// slice.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

import type { ProductionMoveRefs } from './production-move';

export interface ByproductRef {
  readonly id: bigint;
  readonly productId: bigint;
  /** mrp.bom.byproduct.product_qty, in the byproduct UoM. */
  readonly productQty: number;
  readonly uom: UnitOfMeasure;
  readonly operationId: bigint | null;
  readonly costShare: number;
}

export interface FinishedBomRef {
  /** mrp.bom.product_qty, the batch size. */
  readonly productQty: number;
  readonly uom: UnitOfMeasure;
  readonly byproducts: readonly ByproductRef[];
}

export interface MoveFinishedValues {
  readonly productId: bigint;
  readonly productUomQty: number;
  readonly uomId: bigint;
  readonly operationId: bigint | null;
  readonly byproductId: bigint | null;
  readonly date: Date | null;
  readonly dateDeadline: Date | null;
  readonly pickingTypeId: bigint | null;
  readonly locationId: bigint | null;
  readonly locationDestId: bigint | null;
  readonly companyId: bigint | null;
  readonly productionId: bigint | null;
  readonly warehouseId: bigint | null;
  readonly origin: string;
  readonly referenceIds: readonly bigint[];
  readonly propagateCancel: boolean;
  readonly moveDestIds: readonly bigint[];
  readonly costShare: number;
  readonly productionGroupId: bigint | null;
  /** Only the main finished move carries the forecasted location. */
  readonly forecastedLocationId?: bigint | null;
}

interface MoveFinishedValueArgs {
  readonly production: ProductionMoveRefs;
  readonly productId: bigint;
  readonly productUomQty: number;
  readonly uomId: bigint;
  readonly operationId: bigint | null;
  readonly byproductId: bigint | null;
  readonly costShare: number;
  readonly moveDestIds: readonly bigint[];
  readonly productPartnerRef: string;
}

/** _get_move_finished_values (mrp_production.py:1389-1414). */
function getMoveFinishedValues(args: MoveFinishedValueArgs): MoveFinishedValues {
  return {
    productId: args.productId,
    productUomQty: args.productUomQty,
    uomId: args.uomId,
    operationId: args.operationId,
    byproductId: args.byproductId,
    date: args.production.dateFinished,
    dateDeadline: args.production.dateDeadline,
    pickingTypeId: args.production.pickingTypeId,
    locationId: args.production.productionLocationId,
    locationDestId: args.production.locationDestId,
    companyId: args.production.companyId,
    productionId: args.production.id,
    warehouseId: args.production.destWarehouseId,
    origin: args.productPartnerRef,
    referenceIds: args.production.referenceIds,
    propagateCancel: args.production.propagateCancel,
    moveDestIds: args.byproductId === null ? args.moveDestIds : [],
    costShare: args.costShare,
    productionGroupId: args.production.productionGroupId,
  };
}

export interface MovesFinishedValuesInput {
  readonly production: ProductionMoveRefs;
  readonly productId: bigint;
  readonly productName: string;
  readonly productQty: number;
  /** production.uom_id. */
  readonly uom: UnitOfMeasure;
  readonly bom: FinishedBomRef | null;
  /** product_id.partner_ref. */
  readonly productPartnerRef: string;
  /** production.move_dest_ids, already resolved. */
  readonly moveDestIds: readonly bigint[];
  readonly forecastedLocationId: bigint | null;
  /** mrp.bom.byproduct._skip_byproduct_line(production.product_id, ...). */
  readonly shouldSkipByproduct?: (byproduct: ByproductRef) => boolean;
  /** decimal.precision('Product Unit'). */
  readonly uomDigits: number;
}

/**
 * _get_moves_finished_values (mrp_production.py:1416-1432): the finished
 * product move plus one move per BoM byproduct. The byproduct quantity is its
 * BoM quantity scaled by production quantity over BoM batch size, the factor
 * itself converted to the BoM UoM with the default UP rounding. The finished
 * product cannot also be a byproduct.
 */
export function getMovesFinishedValues(input: MovesFinishedValuesInput): MoveFinishedValues[] {
  const byproducts = input.bom?.byproducts ?? [];
  if (byproducts.some((byproduct) => byproduct.productId === input.productId)) {
    throw new Error(
      `You cannot have ${input.productName} as the finished product and in the Byproducts`,
    );
  }

  const moves: MoveFinishedValues[] = [];
  const finishedMove = getMoveFinishedValues({
    production: input.production,
    productId: input.productId,
    productUomQty: input.productQty,
    uomId: input.uom.id,
    operationId: null,
    byproductId: null,
    costShare: 0,
    moveDestIds: input.moveDestIds,
    productPartnerRef: input.productPartnerRef,
  });
  moves.push({ ...finishedMove, forecastedLocationId: input.forecastedLocationId });

  if (byproducts.length > 0 && input.bom) {
    const productUomFactor = computeQuantity(input.uom, input.productQty, input.bom.uom, {
      digits: input.uomDigits,
    });
    for (const byproduct of byproducts) {
      if (input.shouldSkipByproduct?.(byproduct)) continue;
      const qty = byproduct.productQty * (productUomFactor / input.bom.productQty);
      moves.push(
        getMoveFinishedValues({
          production: input.production,
          productId: byproduct.productId,
          productUomQty: qty,
          uomId: byproduct.uom.id,
          operationId: byproduct.operationId,
          byproductId: byproduct.id,
          costShare: byproduct.costShare,
          moveDestIds: [],
          productPartnerRef: input.productPartnerRef,
        }),
      );
    }
  }
  return moves;
}

export interface ExistingFinishedMove {
  readonly id: bigint;
  /** move.date, or null. */
  readonly date: Date | null;
  /** move.date_deadline, or null. */
  readonly dateDeadline: Date | null;
}

export interface MoveFinishedPlanInput {
  readonly state: string;
  /** production.id is in env.context ignore_mo_ids. */
  readonly ignored?: boolean;
  readonly production: ProductionMoveRefs;
  readonly productId: bigint | null;
  readonly productName: string;
  readonly productQty: number;
  /** production.uom_id. */
  readonly uom: UnitOfMeasure;
  readonly bom: FinishedBomRef | null;
  readonly existingMoves: readonly ExistingFinishedMove[];
  readonly productPartnerRef: string;
  readonly moveDestIds: readonly bigint[];
  readonly forecastedLocationId: bigint | null;
  readonly shouldSkipByproduct?: (byproduct: ByproductRef) => boolean;
  /** decimal.precision('Product Unit'). */
  readonly uomDigits: number;
}

export interface MoveFinishedDateUpdate {
  readonly moveId: bigint;
  readonly values: {
    readonly date?: Date;
    readonly dateDeadline?: Date;
  };
}

export interface MoveFinishedPlan {
  /** Non-draft: existing moves whose date or deadline changes. */
  readonly dateUpdates: readonly MoveFinishedDateUpdate[];
  /** Draft: every existing finished move is removed before regeneration. */
  readonly regenerate: boolean;
  readonly create: readonly MoveFinishedValues[];
  /** Existing moves removed by the regeneration (Command.delete + clear). */
  readonly removeMoveIds: readonly bigint[];
}

function sameInstant(left: Date | null, right: Date): boolean {
  return left !== null && left.getTime() === right.getTime();
}

/**
 * _compute_move_finished_ids (mrp_production.py:877-912): a non-draft
 * production only updates the date and deadline of its finished moves. A draft
 * production removes all of them (Command.delete then Command.clear) and
 * regenerates them from the product and BoM; without a product nothing is
 * regenerated. The intermediate commands are summarized as their net effect.
 */
export function planMoveFinishedIds(input: MoveFinishedPlanInput): MoveFinishedPlan {
  const unchanged: MoveFinishedPlan = {
    dateUpdates: [],
    regenerate: false,
    create: [],
    removeMoveIds: [],
  };
  if (input.ignored) return unchanged;

  if (input.state !== 'draft') {
    const values: { date?: Date; dateDeadline?: Date } = {};
    if (input.production.dateFinished) values.date = input.production.dateFinished;
    if (input.production.dateDeadline) values.dateDeadline = input.production.dateDeadline;

    const dateUpdates: MoveFinishedDateUpdate[] = [];
    for (const move of input.existingMoves) {
      const changed =
        (values.date !== undefined && !sameInstant(move.date, values.date)) ||
        (values.dateDeadline !== undefined && !sameInstant(move.dateDeadline, values.dateDeadline));
      if (changed) dateUpdates.push({ moveId: move.id, values });
    }
    return { dateUpdates, regenerate: false, create: [], removeMoveIds: [] };
  }

  const removeMoveIds = input.existingMoves.map((move) => move.id);
  if (input.productId === null) {
    return { dateUpdates: [], regenerate: true, create: [], removeMoveIds };
  }

  const create = getMovesFinishedValues({
    production: input.production,
    productId: input.productId,
    productName: input.productName,
    productQty: input.productQty,
    uom: input.uom,
    bom: input.bom,
    productPartnerRef: input.productPartnerRef,
    moveDestIds: input.moveDestIds,
    forecastedLocationId: input.forecastedLocationId,
    shouldSkipByproduct: input.shouldSkipByproduct,
    uomDigits: input.uomDigits,
  });
  return { dateUpdates: [], regenerate: true, create, removeMoveIds };
}
