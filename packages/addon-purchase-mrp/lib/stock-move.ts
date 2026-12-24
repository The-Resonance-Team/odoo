// Pure ports of the Odoo 20 purchase_mrp extensions of stock.move.
// Source: odoo-old/addons/purchase_mrp/models/stock_move.py.
// Recordsets stay in the caller: a move is plain facts and super()'s result is
// an input, so a null return means "use the parent implementation".

import {
  compareProductUnit,
  computeQuantity,
  isZeroProductUnit,
  type UnitOfMeasure,
} from '@odoo/addon-uom';

export interface PackagingUomInput {
  /** super()._compute_packaging_uom_id() result. */
  readonly defaultPackagingUomId: bigint | null;
  /** move.bom_line_id.bom_id.type, or null without a BoM line. */
  readonly bomLineBomType: string | null;
  /** move.uom_id. */
  readonly uomId: bigint;
}

/**
 * _compute_packaging_uom_id (stock_move.py:13-17): a move of a phantom BoM
 * component keeps its own UoM as packaging UoM; every other move keeps the
 * value computed by super().
 */
export function computePackagingUomId(input: PackagingUomInput): bigint | null {
  if (input.bomLineBomType === 'phantom') return input.uomId;
  return input.defaultPackagingUomId;
}

export interface CostRatioMove {
  readonly state: string;
  readonly productId: bigint;
  readonly pickingId: bigint | null;
  readonly bomLineId: bigint | null;
  readonly costShare: number;
  /** move.quantity, in uom. */
  readonly quantity: number;
  readonly uom: UnitOfMeasure;
}

export interface CostRatioPurchaseLine {
  readonly uom: UnitOfMeasure;
  /** purchase.order.line.product_qty. */
  readonly productQty: number;
  /** purchase.order.line.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** purchase.order.line.move_ids. */
  readonly moves: readonly CostRatioMove[];
}

export interface CostRatioInput {
  /** The quantity argument of _get_cost_ratio. */
  readonly quantity: number;
  /** self.bom_line_id.bom_id.type == 'phantom'. */
  readonly isPhantomBomLine: boolean;
  /** self.purchase_line_id.product_id, or null without a purchase line. */
  readonly purchaseProductId: bigint | null;
  readonly productId: bigint;
  /** self.cost_share. */
  readonly costShare: number;
  /** self.uom_id. */
  readonly moveUom: UnitOfMeasure;
  /** self.quantity, in moveUom. */
  readonly moveQuantity: number;
  /** self.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  readonly pickingId: bigint | null;
  readonly bomLineId: bigint | null;
  readonly purchaseLine: CostRatioPurchaseLine | null;
  /** decimal.precision('Product Unit'). */
  readonly productUnitDigits: number;
}

/**
 * _get_cost_ratio (stock_move.py:19-44) for a phantom kit component bought
 * through another product: the share of the kit's value this move carries,
 * prorated by the received quantity over the product UoM quantity and by the
 * purchase line quantity. Returns null when Odoo delegates to super().
 */
export function computeCostRatio(input: CostRatioInput): number | null {
  if (!input.isPhantomBomLine || input.purchaseProductId === input.productId) {
    return null;
  }
  const uomQuantity = computeQuantity(input.moveUom, input.moveQuantity, input.productUom, {
    digits: input.productUnitDigits,
  });
  if (isZeroProductUnit(uomQuantity, input.productUnitDigits)) return null;
  let unitKitPurchase = 1;
  if (input.purchaseLine !== null) {
    const activeMoves = input.purchaseLine.moves.filter(
      (move) =>
        move.state !== 'cancel' &&
        move.productId === input.productId &&
        move.pickingId !== input.pickingId &&
        move.bomLineId === input.bomLineId &&
        costShareEquals(move.costShare, input.costShare),
    );
    const activeQuantity =
      input.quantity +
      activeMoves.reduce(
        (sum, move) =>
          sum +
          computeQuantity(move.uom, move.quantity, input.productUom, {
            digits: input.productUnitDigits,
          }),
        0,
      );
    if (activeQuantity) {
      const purchaseQty = computeQuantity(
        input.purchaseLine.uom,
        input.purchaseLine.productQty,
        input.purchaseLine.productUom,
        { digits: input.productUnitDigits },
      );
      unitKitPurchase = (input.quantity / activeQuantity) * purchaseQty;
    }
  }
  return (input.costShare / 100) * (input.quantity / uomQuantity) * unitKitPurchase;
}

function costShareEquals(left: number, right: number): boolean {
  // float_compare(..., precision_digits=6)
  return compareProductUnit(left, right, 6) === 0;
}

export interface KitCostShareFacts {
  /** self.bom_line_id.bom_id.type == 'phantom'. */
  readonly isPhantomBomLine: boolean;
  /** self.purchase_line_id.product_id, or null. */
  readonly purchaseProductId: bigint | null;
  readonly productId: bigint;
  readonly costShare: number;
}

/** The purchase_mrp guard shared by the bill methods: a phantom kit move. */
function isKitComponentMove(facts: KitCostShareFacts): boolean {
  return facts.isPhantomBomLine && facts.purchaseProductId !== facts.productId;
}

/**
 * _get_value_from_bill (stock_move.py:46-50): a kit component's bill value is
 * weighted by its cost share.
 */
export function applyKitCostShareToBillValue(baseValue: number, facts: KitCostShareFacts): number {
  if (!isKitComponentMove(facts)) return baseValue;
  return baseValue * (facts.costShare / 100);
}

export interface QuantityFromBillInput {
  /** super()._get_quantity_from_bill(aml, quantity). */
  readonly baseQuantity: number;
  readonly facts: KitCostShareFacts;
  /** aml.product_uom_id. */
  readonly amlUom: UnitOfMeasure;
  /** self.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** The quantity argument, in amlUom. */
  readonly quantity: number;
  readonly productUnitDigits: number;
}

/**
 * _get_quantity_from_bill (stock_move.py:52-56): a kit component converts the
 * bill line quantity to its own product UoM; every other move keeps super()'s.
 */
export function computeQuantityFromBill(input: QuantityFromBillInput): number {
  if (!isKitComponentMove(input.facts)) return input.baseQuantity;
  return computeQuantity(input.amlUom, input.quantity, input.productUom, {
    digits: input.productUnitDigits,
  });
}

/**
 * _prepare_phantom_move_values (stock_move.py:58-62): the values of a phantom
 * component move carry the purchase line when there is one.
 */
export function applyPurchaseLineToPhantomValues<T extends object>(
  values: T,
  purchaseLineId: bigint | null,
): T & { purchaseLineId?: bigint } {
  if (purchaseLineId === null) return values;
  return { ...values, purchaseLineId };
}

/**
 * _merge_moves_fields (stock_move.py:64-68): unless the merge keeps the extra
 * fields, the merged move's cost share is the sum of the merged moves' shares.
 */
export function applyMergedCostShare<T extends object>(
  values: T,
  costShares: readonly number[],
  mergeExtra: boolean,
): T & { costShare?: number } {
  if (mergeExtra) return values;
  return {
    ...values,
    costShare: costShares.reduce((sum, share) => sum + share, 0),
  };
}
