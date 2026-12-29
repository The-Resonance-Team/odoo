// Pure parts of pos_stock's `stock.move` extension: picking order
// selection, move-line lot assignment data, UoM conversion issue detection and
// the picking description.

export interface PickingOrderCandidate {
  id: number;
  isRefundOrNegative: boolean;
  state: string;
  sessionId: number;
}

/**
 * `_get_new_picking_values`: prefer a paid refund/negative order, otherwise
 * the first order.
 */
export function selectPickingOrder<T extends PickingOrderCandidate>(
  orders: readonly T[],
): T | null {
  return (
    orders.find((order) => order.isRefundOrNegative && order.state === 'paid') ?? orders[0] ?? null
  );
}

/** `_get_new_picking_values`: add the PoS session and order to the picking values. */
export function buildNewPickingValues<T extends Record<string, unknown>>(input: {
  baseValues: T;
  order: { id: number; sessionId: number } | null;
}): T & { pos_session_id?: number; pos_order_id?: number } {
  if (!input.order) {
    return input.baseValues;
  }
  return {
    ...input.baseValues,
    pos_session_id: input.order.sessionId,
    pos_order_id: input.order.id,
  };
}

/** `_prepare_lines_data_dict`: group order lines by product, in first-seen order. */
export function prepareLinesDataDict(
  orderLines: readonly { id: number; productId: number }[],
): Map<number, number[]> {
  const linesData = new Map<number, number[]>();
  for (const line of orderLines) {
    const group = linesData.get(line.productId);
    if (group) {
      group.push(line.id);
    } else {
      linesData.set(line.productId, [line.id]);
    }
  }
  return linesData;
}

export interface ProductionLotsPlan {
  validLotKeys: Array<[number, string]>;
  missingLotValues: Array<{ company_id: number; product_id: number; name: string }>;
}

/**
 * `_create_production_lots_for_pos_order`: match existing lots to the pack
 * lots, then value the ones that still need creating when the operation type
 * allows it. The lot search and creation themselves stay with the caller.
 */
export function planProductionLots(input: {
  packLots: readonly { productId: number; lotName: string | null }[];
  lineProductIds: readonly number[];
  moveProductIds: readonly number[];
  createMoveProductIds: readonly number[];
  existingLots: readonly { productId: number; name: string }[];
  companyId: number;
}): ProductionLotsPlan {
  const validLotKeys: Array<[number, string]> = [];
  const remaining = new Map<string, [number, string]>();
  const moveProductIds = new Set(input.moveProductIds);
  for (const lot of input.packLots) {
    if (lot.lotName && moveProductIds.has(lot.productId)) {
      remaining.set(`${lot.productId}:${lot.lotName}`, [lot.productId, lot.lotName]);
    }
  }
  for (const lot of input.existingLots) {
    const key = `${lot.productId}:${lot.name}`;
    if (remaining.has(key)) {
      validLotKeys.push([lot.productId, lot.name]);
      remaining.delete(key);
    }
  }
  const createProductIds = new Set(input.createMoveProductIds);
  const missingLotValues: ProductionLotsPlan['missingLotValues'] = [];
  for (const [productId, lotName] of remaining.values()) {
    if (createProductIds.has(productId)) {
      missingLotValues.push({ company_id: input.companyId, product_id: productId, name: lotName });
    }
  }
  return { validLotKeys, missingLotValues };
}

export interface MoveForLotAssignment {
  id: number;
  productId: number;
  tracking: string;
  useExistingLots: boolean;
  useCreateLots: boolean;
}

/**
 * `_add_mls_related_to_order`: moves assigned as a plain quantity because they
 * have no matching order line, are not lot tracked, or accept no lots at all.
 */
export function classifyMovesForLotAssignment(
  moves: readonly MoveForLotAssignment[],
  lineProductIds: readonly number[],
): number[] {
  const lineProducts = new Set(lineProductIds);
  return moves
    .filter(
      (move) =>
        !lineProducts.has(move.productId) ||
        (move.tracking !== 'lot' && move.tracking !== 'serial') ||
        (!move.useExistingLots && !move.useCreateLots),
    )
    .map((move) => move.id);
}

export interface UomConversionMove {
  uomName: string;
  productUomName: string;
  productUomQty: number;
  uomDiffers: boolean;
  /** Quantity converted with HALF-UP rounding by the uom helper. */
  convertedQty: number;
}

/**
 * `_add_mls_related_to_order`: pairs of units whose conversion rounds to zero,
 * which Odoo turns into a user error.
 */
export function findUomConversionIssues(
  moves: readonly UomConversionMove[],
): Array<[string, string]> {
  const issues: Array<[string, string]> = [];
  for (const move of moves) {
    if (!move.productUomQty || !move.uomDiffers || move.convertedQty) {
      continue;
    }
    const pair: [string, string] = [move.uomName, move.productUomName];
    if (!issues.some(([from, to]) => from === pair[0] && to === pair[1])) {
      issues.push(pair);
    }
  }
  return issues;
}

/** `_get_lot_line_qty`: serial numbers move one unit per line, lots the line qty. */
export function lotLineQty(tracking: string, qty: number): number {
  return tracking === 'serial' ? 1 : Math.abs(qty);
}

export interface DescriptionPickingLine {
  id: number;
  productMatches: boolean;
  attributeValues: readonly {
    displayName: string;
    createVariant: string;
    isCustom: boolean;
  }[];
  customAttributeValues: readonly { displayName: string }[];
}

export interface DescriptionPickingInput {
  hasPosOrder: boolean;
  manualDescription: boolean;
  productDisplayName: string;
  moveDescriptionPicking: string;
  lines: readonly DescriptionPickingLine[];
  seenLineIds: readonly number[];
}

export interface DescriptionPickingResult {
  lineId: number;
  description: string;
}

/**
 * `_compute_description_picking`: for a move linked to PoS orders, describe a
 * line carrying no-variant or custom attribute values instead of the plain
 * product name.
 */
export function computeDescriptionPicking(
  input: DescriptionPickingInput,
): DescriptionPickingResult | null {
  if (!input.hasPosOrder || input.manualDescription) {
    return null;
  }
  const seen = new Set(input.seenLineIds);
  const line = input.lines.find(
    (candidate) =>
      candidate.productMatches &&
      !seen.has(candidate.id) &&
      candidate.attributeValues.some(
        (value) => value.createVariant === 'no_variant' || value.isCustom,
      ),
  );
  if (!line || input.moveDescriptionPicking !== input.productDisplayName) {
    return null;
  }
  const descriptions = line.attributeValues
    .filter((value) => value.createVariant === 'no_variant' && !value.isCustom)
    .map((value) => value.displayName);
  for (const customValue of line.customAttributeValues) {
    descriptions.push(customValue.displayName);
  }
  return { lineId: line.id, description: descriptions.join('\n') };
}
