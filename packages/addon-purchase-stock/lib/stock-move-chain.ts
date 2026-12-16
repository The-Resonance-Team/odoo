// Pure ports of Odoo 20 purchase_stock stock.move document, return and date
// chain decisions.
// Source: odoo-old/addons/purchase_stock/models/stock_move.py
//   _get_upstream_documents_and_responsibles :126-133
//   _get_source_document         :149-151
//   _is_purchase_return          :153-159
//   _get_purchase_line_and_partner_from_chain :161-172
//   _set_date_planned            :174-184
//
// The functions take plain values: no recordset, ORM cache, database or
// translation.

export interface UpstreamLine {
  readonly orderId: bigint;
  readonly userId: bigint | null;
  readonly state: string;
}

export interface UpstreamDocument {
  readonly documentId: bigint;
  readonly responsibleId: bigint | null;
}

/**
 * _get_upstream_documents_and_responsibles (stock_move.py:126-133): the
 * created purchase lines that are not cancelled (nor draft, unless asked)
 * come first, then a non-cancelled purchase line; null means the generic
 * stock implementation applies.
 */
export function selectUpstreamDocuments(input: {
  readonly createdPurchaseLines: readonly UpstreamLine[];
  readonly purchaseLine: UpstreamLine | null;
  readonly includeDraftDocuments: boolean;
}): UpstreamDocument[] | null {
  const created = input.createdPurchaseLines.filter(
    (line) => line.state !== 'cancel' && (line.state !== 'draft' || input.includeDraftDocuments),
  );
  if (created.length > 0) {
    return created.map((line) => ({ documentId: line.orderId, responsibleId: line.userId }));
  }
  if (input.purchaseLine && input.purchaseLine.state !== 'cancel') {
    return [
      {
        documentId: input.purchaseLine.orderId,
        responsibleId: input.purchaseLine.userId,
      },
    ];
  }
  return null;
}

/**
 * _get_source_document (stock_move.py:149-151): the purchase order behind the
 * move's line, else the generic source document.
 */
export function getSourceDocument(input: {
  purchaseLineOrderId: bigint | null;
  currentSourceDocumentId: bigint | null;
}): bigint | null {
  return input.purchaseLineOrderId ?? input.currentSourceDocumentId;
}

export interface PurchaseReturnInput {
  readonly locationDestUsage: string;
  readonly hasOriginReturnedMove: boolean;
  /** location_dest_id is the inter-company location.
   * (Resolved by the caller from the location id.) */
  readonly destinationIsInterCompanyLocation: boolean;
  /** origin_returned_move_id.location_usage. */
  readonly originLocationUsage: string | null;
}

/**
 * _is_purchase_return (stock_move.py:153-159): a move to a supplier, or a
 * return whose destination is the inter-company location or whose origin came
 * from a supplier.
 */
export function isPurchaseReturn(input: PurchaseReturnInput): boolean {
  if (input.locationDestUsage === 'supplier') return true;
  return (
    input.hasOriginReturnedMove &&
    (input.destinationIsInterCompanyLocation || input.originLocationUsage === 'supplier')
  );
}

export interface PurchaseChainInput {
  readonly startMoveId: bigint;
  /** move.move_orig_ids by move id. */
  readonly moveOrigIdsByMoveId: ReadonlyMap<bigint, readonly bigint[]>;
  readonly purchaseLineIdByMoveId: ReadonlyMap<bigint, bigint | null>;
  readonly pickingPartnerIdByMoveId: ReadonlyMap<bigint, bigint | null>;
}

/**
 * _get_purchase_line_and_partner_from_chain (stock_move.py:161-172): breadth
 * first over the origin moves; the first move with a purchase line gives its
 * line and its picking partner.
 */
export function findPurchaseLineAndPartner(input: PurchaseChainInput): {
  readonly purchaseLineId: bigint;
  readonly partnerId: bigint | null;
} | null {
  const queue: bigint[] = [input.startMoveId];
  const queued = new Set<bigint>(queue);
  const seen = new Set<bigint>();
  while (queue.length > 0) {
    const moveId = queue.shift() as bigint;
    if (seen.has(moveId)) continue;
    const purchaseLineId = input.purchaseLineIdByMoveId.get(moveId) ?? null;
    if (purchaseLineId !== null) {
      return {
        purchaseLineId,
        partnerId: input.pickingPartnerIdByMoveId.get(moveId) ?? null,
      };
    }
    seen.add(moveId);
    for (const originId of input.moveOrigIdsByMoveId.get(moveId) ?? []) {
      if (!seen.has(originId) && !queued.has(originId)) {
        queue.push(originId);
        queued.add(originId);
      }
    }
  }
  return null;
}

export interface DatePlannedMove {
  readonly moveId: bigint;
  readonly pickingTypeCode: string;
  readonly pickingState: string;
  readonly purchaseLineId: bigint | null;
}

/**
 * _set_date_planned (stock_move.py:174-184): an incoming, open move sets the
 * planned date of its purchase line once; a line already set in this pass is
 * skipped.
 */
export function selectPurchaseLinesForDate(input: {
  readonly moves: readonly DatePlannedMove[];
  readonly alreadySetIds: ReadonlySet<bigint>;
}): { readonly purchaseLineIds: readonly bigint[]; readonly alreadySetIds: ReadonlySet<bigint> } {
  const alreadySet = new Set(input.alreadySetIds);
  const purchaseLineIds: bigint[] = [];
  for (const move of input.moves) {
    if (
      move.pickingTypeCode !== 'incoming' ||
      move.pickingState === 'done' ||
      move.pickingState === 'cancel' ||
      move.purchaseLineId === null ||
      alreadySet.has(move.purchaseLineId)
    ) {
      continue;
    }
    alreadySet.add(move.purchaseLineId);
    purchaseLineIds.push(move.purchaseLineId);
  }
  return { purchaseLineIds, alreadySetIds: alreadySet };
}
