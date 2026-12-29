// Pure ports of the Odoo 20 purchase_mrp extensions of mrp.production.
// Source: odoo-old/addons/purchase_mrp/models/mrp_production.py.
// Recordsets stay in the caller: moves and purchase lines are plain values.

/** _compute_purchase_order_count (mrp_production.py:16-18): len of the orders. */
export function countPurchaseOrders(purchaseOrderIds: readonly bigint[]): number {
  return purchaseOrderIds.length;
}

/**
 * _get_document_iterate_key (mrp_production.py:40-44): without a key from
 * super(), created purchase lines become the iterate key. Odoo's falsy key is
 * an empty field name, modelled as null.
 */
export function computeDocumentIterateKey(
  baseKey: string | null,
  createdPurchaseLineIds: readonly bigint[],
): string | null {
  if (!baseKey && createdPurchaseLineIds.length > 0) return 'created_purchase_line_ids';
  return baseKey;
}

export interface PurchaseOrderLineRef {
  readonly id: bigint;
  readonly orderId: bigint;
}

export interface ReferencePurchaseLineFacts extends PurchaseOrderLineRef {
  readonly state: string;
  readonly productId: bigint;
  /**
   * Whether (line.move_dest_ids | line.move_ids.move_dest_ids)
   * .raw_material_production_id is set.
   */
  readonly hasRawMaterialProductionDest: boolean;
}

export interface PurchaseOrdersSelectionInput {
  /**
   * The purchase lines reached by the raw moves, in recordset order:
   * moves.created_purchase_line_ids | moves.purchase_line_id.
   */
  readonly movePurchaseLineIds: readonly bigint[];
  /** Every purchase line above and below, for the id -> order mapping. */
  readonly purchaseLines: readonly PurchaseOrderLineRef[];
  /** production.move_raw_ids.product_id. */
  readonly moveRawProductIds: readonly bigint[];
  /** production.reference_ids.purchase_ids.order_line. */
  readonly referencePurchaseLines: readonly ReferencePurchaseLineFacts[];
}

/**
 * _get_purchase_orders (mrp_production.py:46-56): the orders of the purchase
 * lines reached through the raw moves, plus the MTSO orders whose line shares
 * only the reference with the production: not cancelled, for a raw component
 * and with no raw-material production destination. Ids are returned in
 * encounter order, deduplicated.
 */
export function selectPurchaseOrderIds(input: PurchaseOrdersSelectionInput): bigint[] {
  const orderIdByLine = new Map(
    input.purchaseLines.map((line) => [line.id, line.orderId] as const),
  );
  const selected: bigint[] = [];
  const pushOrder = (lineId: bigint): void => {
    const orderId = orderIdByLine.get(lineId);
    if (orderId !== undefined && !selected.includes(orderId)) selected.push(orderId);
  };
  for (const lineId of input.movePurchaseLineIds) pushOrder(lineId);
  for (const line of input.referencePurchaseLines) {
    if (line.state === 'cancel') continue;
    if (!input.moveRawProductIds.includes(line.productId)) continue;
    if (line.hasRawMaterialProductionDest) continue;
    pushOrder(line.id);
  }
  return selected;
}

export interface MergeOrigMove {
  /** mrp.bom.line id of the raw move, or null. */
  readonly bomLineId: bigint | null;
  /** move.move_orig_ids is non-empty. */
  readonly hasMoveOrig: boolean;
  /** move.created_purchase_line_ids. */
  readonly createdPurchaseLineIds: readonly bigint[];
}

/** Odoo's Command.set: the (6, 0, ids) one2many command. */
export type One2manySetCommand = readonly [6, 0, readonly bigint[]];

export interface MergeOrigValues {
  /** Odoo's created_purchase_line_ids value: a set command or the empty list. */
  readonly createdPurchaseLineIds: One2manySetCommand | readonly [];
}

export interface MergeOrigLinksInput {
  /**
   * super()._prepare_merge_orig_links(): BoM line id -> values. Odoo keys a
   * move without a BoM line under False, modelled as null.
   */
  readonly baseOrigLinks: ReadonlyMap<bigint | null, Readonly<Record<string, unknown>>>;
  /** production.move_raw_ids. */
  readonly moveRawMoves: readonly MergeOrigMove[];
}

/**
 * _prepare_merge_orig_links (mrp_production.py:58-68): every raw move that has
 * origins and created purchase lines accumulates those line ids per BoM line;
 * each entry is then written as a set command, or as the empty list when it has
 * none. Set ids keep insertion order (Odoo iterates a Python set).
 */
export function prepareMergeOrigLinks(
  input: MergeOrigLinksInput,
): Map<bigint | null, Readonly<Record<string, unknown>> & MergeOrigValues> {
  const collected = new Map<bigint | null, Set<bigint>>();
  for (const bomLineId of input.baseOrigLinks.keys()) collected.set(bomLineId, new Set());
  for (const move of input.moveRawMoves) {
    if (!move.hasMoveOrig || move.createdPurchaseLineIds.length === 0) continue;
    const ids = collected.get(move.bomLineId) ?? new Set<bigint>();
    for (const id of move.createdPurchaseLineIds) ids.add(id);
    collected.set(move.bomLineId, ids);
  }
  const result = new Map<bigint | null, Readonly<Record<string, unknown>> & MergeOrigValues>();
  for (const [bomLineId, ids] of collected) {
    const base = input.baseOrigLinks.get(bomLineId) ?? {};
    const createdPurchaseLineIds: One2manySetCommand | readonly [] =
      ids.size > 0 ? ([6, 0, [...ids]] as const) : [];
    result.set(bomLineId, { ...base, createdPurchaseLineIds });
  }
  return result;
}
