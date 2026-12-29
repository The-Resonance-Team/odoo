// Pure port of purchase_alternative_stock wizard extensions.
//
// Source: odoo-old/addons/purchase_alternative_stock/wizard/
// purchase_alternative_create.py (Odoo 20 @ 67611077d3ee). These extend
// purchase_alternative's wizard to carry stock picking and move linkage onto
// alternative POs/lines. The ORM Command.set() and super() calls stay with the
// caller; the functions decide the values to merge.

export type AlternativeOrderValues = {
  readonly [key: string]: unknown;
};

export type AlternativeLineValues = {
  readonly [key: string]: unknown;
};

export type OriginPoStock = {
  readonly pickingTypeId: number | null;
  /** purchase.reference ids linked to the origin PO. */
  readonly referenceIds: readonly number[];
};

/**
 * _get_alternative_values (:10-17): copy the origin PO's picking type and
 * references onto every alternative order value produced by super().
 * The caller wraps `referenceIds` in an ORM Command.set().
 */
export function applyAlternativeStockValues<T extends AlternativeOrderValues>(
  baseValues: readonly T[],
  origin: OriginPoStock,
): (T & { picking_type_id: number | null; reference_ids: readonly number[] })[] {
  return baseValues.map((val) => ({
    ...val,
    picking_type_id: origin.pickingTypeId,
    reference_ids: [...origin.referenceIds],
  }));
}

/**
 * _get_alternative_line_value (:20-24): link the original line's destination
 * moves onto the alternative line when any exist. The caller wraps
 * `move_dest_ids` in an ORM Command.set().
 */
export function applyAlternativeLineMoveDest<T extends AlternativeLineValues>(
  baseLine: T,
  moveDestIds: readonly number[],
): T | (T & { move_dest_ids: readonly number[] }) {
  if (moveDestIds.length > 0) {
    return { ...baseLine, move_dest_ids: [...moveDestIds] };
  }
  return { ...baseLine };
}
