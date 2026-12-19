// Pure ports of the delivery note wizards.
// Source: odoo-old/addons/delivery/wizard/delivery_note.py and
// delivery_note_line.py (pinned 67611077d3ee):
//   delivery_note.py _compute_tracking_url       :27-37
//   delivery_note.py action_confirm              :39-47
//   delivery_note.py _get_report_lang           :71-73
//   delivery_note_line.py _compute_product_uom_qty      :20-23
//   delivery_note_line.py _compute_remaining_qty_to_ship :25-30
//   delivery_note_line.py _update_sol_qty_delivered      :32-35
// Sequences, mail sending and the quantity write stay in the caller.

/**
 * _compute_tracking_url (:27-37): the carrier tracking URL with the
 * <shipmenttrackingnumber> placeholder replaced by the reference, or False
 * (null) when either is missing. Python str.replace replaces every occurrence.
 */
export function computeTrackingUrl(input: {
  readonly trackingUrl?: string | false | null;
  readonly trackingRef?: string | false | null;
}): string | null {
  if (input.trackingUrl && input.trackingRef) {
    return input.trackingUrl.replaceAll('<shipmenttrackingnumber>', input.trackingRef);
  }
  return null;
}

/** _compute_product_uom_qty (:20-23): ordered quantity minus delivered quantity. */
export function computeNoteLineProductUomQty(sol: {
  readonly productUomQty: number;
  readonly qtyDelivered: number;
}): number {
  return sol.productUomQty - sol.qtyDelivered;
}

/** _compute_remaining_qty_to_ship (:25-30): ordered - to ship - already delivered. */
export function computeRemainingQtyToShip(input: {
  readonly solProductUomQty: number;
  readonly productUomQty: number;
  readonly solQtyDelivered: number;
}): number {
  return input.solProductUomQty - input.productUomQty - input.solQtyDelivered;
}

/**
 * action_confirm (:39-47): the lines to ship (a truthy quantity) and their
 * delivered-quantity updates. Odoo skips the note entirely when none is left.
 */
export function planDeliveryNoteConfirm(
  lines: readonly { readonly id: bigint; readonly productUomQty: number }[],
): { readonly lineIds: readonly bigint[]; readonly hasLinesToShip: boolean } {
  const lineIds = lines.filter((line) => line.productUomQty !== 0).map((line) => line.id);
  return { lineIds, hasLinesToShip: lineIds.length > 0 };
}

/** _get_report_lang (:71-73): the partner language, falling back to the environment's. */
export function getReportLang(
  partnerLang: string | false | null | undefined,
  envLang: string,
): string {
  return partnerLang ? partnerLang : envLang;
}
