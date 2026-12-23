/**
 * Pure ports of the stock.picking.batch delivery guide buttons and
 * delegation in l10n_ar_stock/models/stock_picking_batch.py.
 */

/** Values `_compute_l10n_ar_delivery_guide_buttons` depends on. */
export interface BatchDeliveryGuideInput {
  readonly state: string;
  /** `picking_type_id.l10n_ar_document_type_id`. */
  readonly documentTypeId?: number | false | null;
  /** `picking_ids`, projected to the two delivery guide flags. */
  readonly pickings: readonly {
    readonly allowGenerate?: boolean;
    readonly allowSend?: boolean;
  }[];
}

/** The two computed batch button flags. */
export interface BatchDeliveryGuideButtons {
  readonly showGenerate: boolean;
  readonly showSend: boolean;
}

/**
 * `_compute_l10n_ar_delivery_guide_buttons` (stock_picking_batch.py:14-28): a
 * button shows on a done batch whose picking type has a document type when any
 * picking allows the action.
 */
export function computeDeliveryGuideButtons(
  input: BatchDeliveryGuideInput,
): BatchDeliveryGuideButtons {
  const isDone = input.state === 'done';
  const hasDocumentType = Boolean(input.documentTypeId);
  return {
    showGenerate:
      hasDocumentType && isDone && input.pickings.some((picking) => picking.allowGenerate),
    showSend: hasDocumentType && isDone && input.pickings.some((picking) => picking.allowSend),
  };
}

/**
 * `l10n_ar_action_create_delivery_guide` delegation (stock_picking_batch.py:30-31):
 * `picking_ids.filtered('l10n_ar_allow_generate_delivery_guide')`.
 */
export function selectBatchPickingsToGenerate<T extends { readonly allowGenerate?: boolean }>(
  pickings: readonly T[],
): T[] {
  return pickings.filter((picking) => picking.allowGenerate);
}

/**
 * `l10n_ar_action_send_delivery_guide` delegation (stock_picking_batch.py:33-34):
 * `picking_ids.filtered('l10n_ar_allow_send_delivery_guide')`, sent async.
 */
export function selectBatchPickingsToSend<T extends { readonly allowSend?: boolean }>(
  pickings: readonly T[],
): T[] {
  return pickings.filter((picking) => picking.allowSend);
}
