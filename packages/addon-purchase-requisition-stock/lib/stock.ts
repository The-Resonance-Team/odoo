// Pure ports of Odoo 20 purchase_requisition_stock stock rule and stock move
// decisions.
// Source: odoo-old/addons/purchase_requisition_stock/models/stock.py
//   _prepare_purchase_order           :10-19
//   _make_po_get_domain               :21-28
//   _get_supplier_requisition         :30-33
//   _get_upstream_documents_and_responsibles :42-48
//
// The functions take plain values: no recordset, ORM cache, database or
// translation.

export interface SupplierRequisitionInfo {
  readonly purchaseRequisitionId: bigint | null;
}

/**
 * _get_supplier_requisition (stock.py:30-33): the requisition comes from the
 * supplierinfo attached to the procurement's supplier. A missing supplierinfo
 * means no requisition.
 */
export function getSupplierRequisitionId(
  supplierInfo: SupplierRequisitionInfo | null | undefined,
): bigint | null {
  return supplierInfo?.purchaseRequisitionId ?? null;
}

export interface RequisitionRef {
  readonly id: bigint;
  readonly name: string | null;
  readonly currencyId: bigint | null;
}

export interface PurchaseOrderRequisitionPatch {
  readonly partnerRef: string | null;
  readonly requisitionId: bigint | null;
  readonly currencyId?: bigint;
}

/**
 * _prepare_purchase_order (stock.py:10-19): a purchase order created by a
 * stock rule carries the supplier requisition's name, id and currency. When no
 * requisition is linked, partner_ref and requisition_id are cleared (matching
 * Odoo's empty-recordset assignment) and currency is left unchanged.
 */
export function preparePurchaseOrderRequisitionValues(
  requisition: RequisitionRef | null,
): PurchaseOrderRequisitionPatch {
  if (!requisition) {
    return { partnerRef: null, requisitionId: null };
  }
  const patch: PurchaseOrderRequisitionPatch = {
    partnerRef: requisition.name,
    requisitionId: requisition.id,
  };
  if (requisition.currencyId !== null) {
    return { ...patch, currencyId: requisition.currencyId };
  }
  return patch;
}

export type DomainTuple = readonly [string, string, unknown];

/**
 * _make_po_get_domain (stock.py:21-28): when a requisition is present, group
 * purchase orders by requisition so procurements from the same requisition land
 * on the same PO.
 */
export function addRequisitionToPoDomain(
  domain: readonly DomainTuple[],
  requisitionId: bigint | null,
): DomainTuple[] {
  if (requisitionId === null) return [...domain];
  return [...domain, ['requisition_id', '=', requisitionId]];
}

export interface RequisitionLineRef {
  readonly requisitionId: bigint;
  readonly requisitionUserId: bigint | null;
  readonly requisitionState: string;
}

export interface UpstreamRequisitionDocument {
  readonly requisitionId: bigint;
  readonly userId: bigint | null;
}

/** Requisition states that do not produce upstream documents (stock.py:46). */
export const EXCLUDED_REQUISITION_STATES = new Set(['done', 'cancel']);

/**
 * _get_upstream_documents_and_responsibles (stock.py:42-48): requisition lines
 * contribute their active (not done/cancelled) requisition as an upstream
 * document. When there are no requisition lines the caller should delegate to
 * super (signalled by null). When lines exist, the filtered list is returned
 * even if empty.
 */
export function selectUpstreamRequisitionDocuments(
  lines: readonly RequisitionLineRef[],
): UpstreamRequisitionDocument[] | null {
  if (lines.length === 0) return null;
  return lines
    .filter((line) => !EXCLUDED_REQUISITION_STATES.has(line.requisitionState))
    .map((line) => ({ requisitionId: line.requisitionId, userId: line.requisitionUserId }));
}
