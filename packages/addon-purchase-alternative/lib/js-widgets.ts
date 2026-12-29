// Pure decisions of Odoo 20 purchase_alternative's JavaScript widgets.
// Source: odoo-old/addons/purchase_alternative/static/src/
//   widgets/purchase_order_alternatives_widget.js
//     FieldMany2ManyAltPOsRenderer.isCurrentRecord :7-11
//     FieldMany2ManyAltPOs.openRecord             :40-49
//   views/purchase_order_line_compare_list_renderer.js
//     updateBestFields                           :25-35
//     getCellClass                               :37-48
//
// The Owl components, the ORM service and the registry stay with the caller.

export interface BestFields {
  readonly bestPriceIds: readonly number[];
  readonly bestDateIds: readonly number[];
  readonly bestPriceUnitIds: readonly number[];
}

/** isCurrentRecord (:7-11): the row is the record being edited. */
export function isCurrentRecord(recordResId: number | null, currentResId: number | null): boolean {
  return recordResId === currentResId;
}

export interface UnlinkButtonVisibilityInput {
  readonly displayOptionalFields: boolean;
  readonly hasX2ManyAction: boolean;
  readonly isCurrentRecord: boolean;
}

/**
 * The Row template xpath (purchase_order_alternatives_widget.xml): the unlink
 * button is hidden on the current record so a PO cannot unlink itself.
 */
export function shouldShowUnlinkButton(input: UnlinkButtonVisibilityInput): boolean {
  return (input.displayOptionalFields || input.hasX2ManyAction) && !input.isCurrentRecord;
}

/** openRecord (:40-49): never reopen the record already open. */
export function shouldOpenRecord(recordResId: number | null, currentResId: number | null): boolean {
  return recordResId !== currentResId;
}

export interface CompareContext {
  readonly purchaseOrderId?: number | null;
  readonly activeId?: number | null;
}

/** updateBestFields (:26-30): the order the best lines are computed for. */
export function selectCompareOrderId(context: CompareContext): number | null {
  return context.purchaseOrderId || context.activeId || null;
}

/**
 * getCellClass (:37-48): the column whose best line gets the success class.
 * Returns the class suffix Odoo appends to the renderer's own classes.
 */
export function computeBestCellClassSuffix(
  columnName: string,
  lineId: number,
  bestFields: BestFields,
): string {
  const isBestPrice = bestFields.bestPriceIds.includes(lineId);
  if (
    (columnName === 'price_subtotal' && isBestPrice) ||
    (columnName === 'price_total_cc' && isBestPrice) ||
    (columnName === 'date_planned' && bestFields.bestDateIds.includes(lineId)) ||
    (columnName === 'price_unit' && bestFields.bestPriceUnitIds.includes(lineId))
  ) {
    return ' text-success';
  }
  return '';
}
