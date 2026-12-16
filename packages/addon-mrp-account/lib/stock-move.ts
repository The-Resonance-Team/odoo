// Pure ports of Odoo 20 stock.move valuation bridges in mrp_account.
// Source: odoo-old/addons/mrp_account/models/stock_move.py.
// Moves are plain values; ORM searches and writes stay in the caller.

import { computeQuantity, floatRound } from '@odoo/addon-uom';

import type { CostMethod } from '@odoo/addon-stock-account';
import type { UnitOfMeasure } from '@odoo/addon-uom';

export interface ChangedMove {
  readonly productCostMethod: CostMethod;
  readonly rawMaterialProductionId: bigint | null;
}

export interface FinishedMoveRef {
  readonly id: bigint;
  readonly state: string;
  readonly productCostMethod: CostMethod;
  readonly date: Date;
}

export interface ProductionFinishedMoves {
  readonly productionId: bigint;
  readonly state: string;
  readonly finishedMoves: readonly FinishedMoveRef[];
}

export interface RevaluePlan {
  readonly finishedMoveIds: readonly bigint[];
  readonly recomputeDate: Date | null;
}

/**
 * _set_value (stock_move.py:12-23): when a completed production's FIFO/AVCO
 * component value changes, its done FIFO/AVCO finished moves are revalued from
 * the earliest finished date. skipCheck is Odoo's early return.
 */
export function planFinishedMoveRevalue(
  changedMoves: readonly ChangedMove[],
  productions: readonly ProductionFinishedMoves[],
  skipCheck = false,
): RevaluePlan {
  if (skipCheck) return { finishedMoveIds: [], recomputeDate: null };
  const productionIds = new Set(
    changedMoves
      .filter((move) => move.productCostMethod === 'fifo' || move.productCostMethod === 'average')
      .map((move) => move.rawMaterialProductionId)
      .filter((id): id is bigint => id !== null),
  );
  const seen = new Set<bigint>();
  const finishedMoveIds: bigint[] = [];
  let recomputeDate: Date | null = null;
  for (const production of productions) {
    if (production.state !== 'done' || !productionIds.has(production.productionId)) continue;
    for (const move of production.finishedMoves) {
      if (move.state !== 'done') continue;
      if (move.productCostMethod !== 'fifo' && move.productCostMethod !== 'average') continue;
      if (!seen.has(move.id)) {
        seen.add(move.id);
        finishedMoveIds.push(move.id);
      }
      if (recomputeDate === null || move.date.getTime() < recomputeDate.getTime()) {
        recomputeDate = move.date;
      }
    }
  }
  return { finishedMoveIds, recomputeDate };
}

export interface ValueFromProductionInput {
  /** self.product_id == production.product_id. */
  readonly isMainProduct: boolean;
  /** The quantity _get_value_from_production receives. */
  readonly quantity: number;
  /** abs(sum(raw done moves value)). */
  readonly rawMovesValue: number;
  /** production.workorder_ids._cal_cost(). */
  readonly workorderCost: number;
  readonly extraCost: number;
  /** sum(main finished moves._get_valued_qty()). */
  readonly mainQuantity: number;
  /** sum(finished byproduct moves.cost_share), for the main product. */
  readonly byproductCostShare: number;
  /** self.cost_share, for a byproduct. */
  readonly selfCostShare: number;
  /** self._get_valued_qty(), for a byproduct. */
  readonly valuedQuantity: number;
}

export interface ProductionValue {
  readonly value: number;
  readonly quantity: number;
}

/**
 * _get_value_from_production (stock_move.py:25-52) for a production move on a
 * FIFO/AVCO product: the total cost is the raw value plus workorders plus the
 * extra cost per main unit, split by the cost share and prorated by quantity.
 * Odoo falls back to stock_account's implementation otherwise; that fallback
 * is not part of this port.
 */
export function computeValueFromProduction(input: ValueFromProductionInput): ProductionValue {
  const totalCost =
    input.rawMovesValue + input.workorderCost + input.extraCost * input.mainQuantity;
  let costShare: number;
  let outputQuantity: number;
  if (input.isMainProduct) {
    costShare = floatRound(1 - input.byproductCostShare / 100, { precisionRounding: 0.0001 });
    outputQuantity = input.mainQuantity;
  } else {
    costShare = input.selfCostShare / 100;
    outputQuantity = input.valuedQuantity;
  }
  const value = outputQuantity ? (totalCost * costShare * input.quantity) / outputQuantity : 0;
  return { value, quantity: input.quantity };
}

export interface KitMove {
  readonly bomLineId: bigint;
  /** m.bom_line_id.bom_id.type. */
  readonly bomType: string;
}

export interface KitExplosionLine {
  readonly lineId: bigint;
  /** line_data['qty'], in the line UoM. */
  readonly qty: number;
  readonly lineUom: UnitOfMeasure;
  readonly productUom: UnitOfMeasure;
}

export interface QtyPerKitInput {
  readonly lines: readonly KitExplosionLine[];
  readonly rootBomUom: UnitOfMeasure;
  readonly rootBomProductQty: number;
  readonly kitProductUom: UnitOfMeasure;
}

/**
 * The qty_per_kit_by_line loop of _get_price_unit (stock_move.py:80-85): one
 * component quantity in the component UoM per one kit, scaled by the root BoM
 * batch size. Repeated lines accumulate.
 */
export function computeQtyPerKitByLine(input: QtyPerKitInput): ReadonlyMap<bigint, number> {
  const denominator = computeQuantity(
    input.rootBomUom,
    input.rootBomProductQty,
    input.kitProductUom,
    {
      round: false,
    },
  );
  if (denominator === 0) throw new Error('division by zero: root BoM quantity is zero');
  const quantities = new Map<bigint, number>();
  for (const line of input.lines) {
    const qty = computeQuantity(line.lineUom, line.qty, line.productUom, { round: false });
    quantities.set(line.lineId, (quantities.get(line.lineId) ?? 0) + qty / denominator);
  }
  return quantities;
}

export interface KitPriceUnitInput {
  readonly kitMoves: readonly KitMove[];
  /** qty_per_kit_by_line. */
  readonly qtyPerKitByLine: ReadonlyMap<bigint, number>;
  /** super()._get_price_unit() for the moves of each BoM line. */
  readonly componentPrices: ReadonlyMap<bigint, number>;
  /** bom_line.product_id.is_storable. */
  readonly storableByBomLineId: ReadonlyMap<bigint, boolean>;
  readonly includeConsumable: boolean;
}

/**
 * The kit pricing loop of _get_price_unit (stock_move.py:87-95). Returns null
 * when there is no phantom kit move: Odoo then delegates to stock_account's
 * price unit. The caller resolves the root BoM and explosion.
 */
export function computeKitPriceUnit(input: KitPriceUnitInput): number | null {
  const kitMoves = input.kitMoves.filter((move) => move.bomType === 'phantom');
  if (kitMoves.length === 0) return null;
  let priceUnit = 0;
  for (const bomLineId of new Set(kitMoves.map((move) => move.bomLineId))) {
    if (!(input.storableByBomLineId.get(bomLineId) ?? false) && !input.includeConsumable) continue;
    const componentPrice = input.componentPrices.get(bomLineId) ?? 0;
    priceUnit += componentPrice * (input.qtyPerKitByLine.get(bomLineId) ?? 0);
  }
  return priceUnit;
}
