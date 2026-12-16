// Pure ports of Odoo 20 purchase_stock stock.move field computes, order
// synchronisation and return chain decisions.
// Source: odoo-old/addons/purchase_stock/models/stock_move.py
//   _compute_origin_company_id   :31-36
//   _compute_packaging_uom_id    :38-42
//   _compute_partner_id          :44-48
//   _compute_description_picking :50-65
//   _action_synch_order          :76-108
//   _should_ignore_pol_price     :110-112
//   _prepare_move_split_vals     :114-120
//   _get_upstream_documents_and_responsibles :126-133
//   _get_source_document         :149-151
//   _is_purchase_return          :153-159
//   _get_purchase_line_and_partner_from_chain :161-172
//   _set_date_planned            :174-184
//
// The functions take plain values: no recordset, ORM cache, database or
// translation.

export interface OriginCompanyInput {
  readonly companyId: bigint;
  /** purchase_line_id.company_id; null without a purchase line. */
  readonly purchaseLineCompanyId: bigint | null;
}

/**
 * _compute_origin_company_id (stock_move.py:31-36): a move generated for a
 * purchase line of another company originates there.
 */
export function computeOriginCompanyId(input: OriginCompanyInput): bigint {
  if (input.purchaseLineCompanyId !== null && input.purchaseLineCompanyId !== input.companyId) {
    return input.purchaseLineCompanyId;
  }
  return input.companyId;
}

/**
 * _compute_packaging_uom_id (stock_move.py:38-42): a purchase move packages in
 * the purchase line UoM.
 */
export function computePackagingUomId(input: {
  readonly currentUomId: bigint | null;
  readonly purchaseLineUomId: bigint | null;
}): bigint | null {
  return input.purchaseLineUomId ?? input.currentUomId;
}

/**
 * _compute_partner_id (stock_move.py:44-48): the generic partner compute is
 * skipped for dropshipped moves, whose partner is set directly.
 */
export function shouldComputePartnerId(isDropshipped: boolean): boolean {
  return !isDropshipped;
}

export interface SellerDescription {
  readonly productCode?: string | null;
  readonly productName?: string | null;
}

export interface DescriptionPickingInput {
  readonly hasPurchaseLine: boolean;
  /** move.description_picking_manual. */
  readonly descriptionPickingManual: boolean;
  /** move.description_picking before the compute. */
  readonly currentDescription: string;
  /** purchase_line_id.selected_seller_id. */
  readonly seller: SellerDescription | null;
  /** product._get_picking_description(picking_type) is non-empty. */
  readonly hasReceiptDescription: boolean;
  /** purchase_line_id.product_no_variant_attribute_value_ids. */
  readonly noVariantAttributes: readonly {
    readonly attributeName: string;
    readonly valueName: string;
  }[];
}

/**
 * _compute_description_picking (stock_move.py:50-65): for a line-linked move
 * with a manual description off, the description is the no-variant
 * attributes (only when the product has a receipt description), the vendor
 * reference and the current description, joined by newlines. The vendor
 * reference is dropped when already part of the current description.
 */
export function computeDescriptionPicking(input: DescriptionPickingInput): string {
  if (!input.hasPurchaseLine || input.descriptionPickingManual) {
    return input.currentDescription;
  }
  let vendorReference = input.seller?.productCode ? `[${input.seller.productCode}]` : '';
  if (input.seller?.productName) vendorReference += ` ${input.seller.productName}`;
  if (
    input.currentDescription &&
    vendorReference.trim() &&
    input.currentDescription.includes(vendorReference.trim())
  ) {
    vendorReference = '';
  }
  const noVariantAttributes = input.hasReceiptDescription
    ? input.noVariantAttributes
        .map((attribute) => `${attribute.attributeName}: ${attribute.valueName}`)
        .join('\n')
    : '';
  return [noVariantAttributes, vendorReference, input.currentDescription]
    .filter((part) => part)
    .join('\n')
    .trim();
}

export interface SynchMoveFacts {
  readonly pickingPurchaseId: bigint | null;
  readonly returnPurchaseId: bigint | null;
  readonly locationUsage: string;
  readonly locationDestUsage: string;
  readonly toRefund: boolean;
  readonly purchaseLineId: bigint | null;
  readonly picked: boolean;
  readonly quantity: number;
  readonly productId: bigint;
  readonly uomId: bigint;
  readonly orderId: bigint;
  /** product.purchase_method: 'purchase' (ordered) or 'receive' (received). */
  readonly purchaseMethod: string;
  /** A purchase order line of the same product, if any. */
  readonly existingLineId: bigint | null;
}

export interface SynchOrderLineValues {
  readonly moveIds: readonly bigint[];
  readonly orderId: bigint;
  readonly productId: bigint;
  readonly productQty: number;
  readonly uomId: bigint;
  readonly qtyReceived: number;
  readonly priceUnit?: number;
}

export type SynchOrderResult =
  | { readonly action: 'skip' }
  | { readonly action: 'link'; readonly lineId: bigint }
  | { readonly action: 'create'; readonly values: SynchOrderLineValues };

/**
 * _action_synch_order (stock_move.py:76-108), one move: a picked move of a
 * supplier or transit location (or a refunded return to supplier) on a
 * purchase-linked picking either links to the existing line of its product or
 * creates a line carrying the moved quantity (negative when leaving). A
 * purchased-on-ordered-qty product gets no unit price.
 */
export function buildSynchOrderLineValues(move: SynchMoveFacts, moveId: bigint): SynchOrderResult {
  const purchaseOrderId = move.pickingPurchaseId ?? move.returnPurchaseId;
  const fromSupplierOrTransit =
    move.locationUsage === 'supplier' ||
    move.locationUsage === 'transit' ||
    (move.locationDestUsage === 'supplier' && move.toRefund);
  if (!purchaseOrderId || !fromSupplierOrTransit || move.purchaseLineId || !move.picked) {
    return { action: 'skip' };
  }
  if (move.existingLineId !== null) return { action: 'link', lineId: move.existingLineId };
  const negative = move.locationDestUsage === 'supplier' || move.locationDestUsage === 'transit';
  const values: SynchOrderLineValues = {
    moveIds: [moveId],
    orderId: move.orderId,
    productId: move.productId,
    productQty: 0,
    uomId: move.uomId,
    qtyReceived: negative ? -move.quantity : move.quantity,
  };
  return {
    action: 'create',
    values: move.purchaseMethod === 'purchase' ? { ...values, priceUnit: 0 } : values,
  };
}

/**
 * _should_ignore_pol_price (stock_move.py:110-112): a returned move, a move
 * without purchase line or a move without product keeps its own price.
 */
export function shouldIgnorePolPrice(input: {
  readonly hasOriginReturnedMove: boolean;
  readonly hasPurchaseLine: boolean;
  readonly hasProduct: boolean;
}): boolean {
  return input.hasOriginReturnedMove || !input.hasPurchaseLine || !input.hasProduct;
}

export interface MoveSplitInput {
  /** move.procure_method. */
  readonly procureMethod: string;
  /** move.created_purchase_line_ids. */
  readonly createdPurchaseLineIds: readonly bigint[];
  readonly purchaseLineId: bigint | null;
}

export interface MoveSplitValues {
  /** Set only for a make-to-order move with created lines. */
  readonly createdPurchaseLineIds: readonly bigint[] | null;
  readonly purchaseLineId: bigint | null;
}

/**
 * _prepare_move_split_vals (stock_move.py:114-120): a backordered
 * make-to-order move keeps its created purchase lines, and every split keeps
 * the purchase line.
 */
export function prepareMoveSplitVals(input: MoveSplitInput): MoveSplitValues {
  return {
    createdPurchaseLineIds:
      input.procureMethod === 'make_to_order' && input.createdPurchaseLineIds.length > 0
        ? input.createdPurchaseLineIds
        : null,
    purchaseLineId: input.purchaseLineId,
  };
}
