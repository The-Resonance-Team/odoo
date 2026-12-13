// Pure ports of the stock_account extension of account.move.
// Source: odoo-old/addons/stock_account/models/account_move.py (pinned
// 67611077d3ee):
//   _get_lines_onchange_currency         :15-17
//   copy_data                           :19-34
//   _post                               :36-48
//   button_draft                        :50-54
//   button_cancel                       :56-66
//   _extract_extra_invoiced_lot_values   :81-88
//   action_show_product_value           :90-98
// Recordset unions, the copy, the post/cancel workflow and the unlink stay in
// the caller: these functions only decide values.

import type { MoveLineDisplayType } from '@odoo/addon-account';

// ---------------------------------------------------------------------------
// _get_lines_onchange_currency (:15-17)
// ---------------------------------------------------------------------------

/**
 * `_get_lines_onchange_currency` (:15-17): the currency onchange keeps every
 * line but a COGS line.
 */
export function selectLinesOnchangeCurrency<
  T extends { readonly displayType: MoveLineDisplayType },
>(lines: readonly T[]): T[] {
  return lines.filter((line) => line.displayType !== 'cogs');
}

// ---------------------------------------------------------------------------
// copy_data (:19-34)
// ---------------------------------------------------------------------------

/** A one2many command tuple as `copy_data` returns it: `(command, id, values)`. */
export type MoveLineCommand = readonly [
  command: number,
  id: number | bigint | null,
  values: Readonly<Record<string, unknown>>,
];

/** One `copy_data` vals dict: the copied fields and the copied line commands. */
export interface CopyDataVals {
  readonly line_ids?: readonly MoveLineCommand[];
  readonly [key: string]: unknown;
}

/**
 * `copy_data` (:19-34): when a journal entry is copied, a create command for a
 * COGS line that has a `cogs_origin_id` is dropped, because `_create_cogs_lines`
 * regenerates it on post. A synthetic COGS line without an origin (e.g. the
 * accrual wizard's simulated adjustment) has nothing to regenerate it and is
 * kept. With `move_reverse_cancel` every line is kept.
 */
export function filterCopiedCogsLines<T extends CopyDataVals>(
  valsList: readonly T[],
  moveReverseCancel: boolean,
): T[] {
  if (moveReverseCancel) {
    return valsList.map((vals) => ({ ...vals }));
  }
  return valsList.map((vals) => {
    const lineIds = vals.line_ids;
    if (!lineIds) {
      return { ...vals };
    }
    return {
      ...vals,
      line_ids: lineIds.filter(
        (lineVals) =>
          lineVals[0] !== 0 ||
          !(lineVals[2].display_type === 'cogs' && Boolean(lineVals[2].cogs_origin_id)),
      ),
    };
  });
}

// ---------------------------------------------------------------------------
// _post (:36-48), button_draft (:50-54), button_cancel (:56-66)
// ---------------------------------------------------------------------------

/** One move of a line's `cogs_move_ids`, projected to the filter flags. */
export interface CogsMoveFlag {
  readonly moveId: bigint;
  /** `is_in`. */
  readonly isIn: boolean;
  /** `is_dropship`. */
  readonly isDropship: boolean;
}

/** One line with its `cogs_move_ids`. */
export interface CogsMoveLine {
  readonly cogsMoves: readonly CogsMoveFlag[];
}

/**
 * The filter every COGS revaluation shares: `cogs_move_ids.filtered(lambda m:
 * m.is_in or m.is_dropship)`. The many2many is a union, so a move reachable
 * from two lines is returned once, in first-occurrence order.
 */
export function selectMovesToSetValue(lines: readonly CogsMoveLine[]): bigint[] {
  const moveIds = new Set<bigint>();
  for (const line of lines) {
    for (const move of line.cogsMoves) {
      if (move.isIn || move.isDropship) {
        moveIds.add(move.moveId);
      }
    }
  }
  return [...moveIds];
}

export interface PostCogsInput {
  /** `move_reverse_cancel` in the context. */
  readonly moveReverseCancel: boolean;
  readonly lines: readonly CogsMoveLine[];
}

export interface CogsRevaluationPlan {
  readonly revalueMoveIds: readonly bigint[];
}

/**
 * `_post` (:36-48): a move posted to cancel another one changes nothing.
 * Otherwise the COGS moves of its lines that are incoming or dropshipped are
 * revalued after the super post. The `_set_value()` call is the caller's.
 */
export function planPostCogs(input: PostCogsInput): CogsRevaluationPlan {
  if (input.moveReverseCancel) {
    return { revalueMoveIds: [] };
  }
  return { revalueMoveIds: selectMovesToSetValue(input.lines) };
}

/**
 * `button_draft` (:50-54): after the super reset, the same incoming or
 * dropshipped COGS moves are revalued.
 */
export function planDraftCogs(lines: readonly CogsMoveLine[]): CogsRevaluationPlan {
  return { revalueMoveIds: selectMovesToSetValue(lines) };
}

/** One line of the move before the cancel unlink. */
export interface CancelCogsLine extends CogsMoveLine {
  readonly lineId: bigint;
  readonly displayType: MoveLineDisplayType;
}

export interface CancelCogsPlan extends CogsRevaluationPlan {
  readonly cogsLineIdsToUnlink: readonly bigint[];
}

/**
 * `button_cancel` (:56-66): every COGS line of the move is unlinked (they
 * should already be gone after `button_draft`, but an RPC call may skip it),
 * then the incoming or dropshipped COGS moves are revalued. The unlink and the
 * `_set_value()` calls are the caller's.
 */
export function planCancelCogs(lines: readonly CancelCogsLine[]): CancelCogsPlan {
  return {
    cogsLineIdsToUnlink: lines
      .filter((line) => line.displayType === 'cogs')
      .map((line) => line.lineId),
    revalueMoveIds: selectMovesToSetValue(lines),
  };
}

// ---------------------------------------------------------------------------
// _extract_extra_invoiced_lot_values (:81-88)
// ---------------------------------------------------------------------------

/** One entry of `product_id.lot_properties_definition`. */
export interface LotPropertyDefinition {
  readonly name: string;
  readonly [key: string]: unknown;
}

export interface ExtraInvoicedLotValues {
  readonly lotProperties: LotPropertyDefinition[];
}

/**
 * `_extract_extra_invoiced_lot_values` (:81-88): each lot property definition
 * gains the value the lot stores for its name (`lot_properties.get(name)`,
 * undefined when unset). `lot.ensure_one()` is the caller's.
 */
export function extractExtraInvoicedLotValues(input: {
  readonly lotPropertiesDefinition: readonly LotPropertyDefinition[];
  readonly lotProperties: Readonly<Record<string, unknown>>;
}): ExtraInvoicedLotValues {
  return {
    lotProperties: input.lotPropertiesDefinition.map((prop) => ({
      ...prop,
      value: input.lotProperties[prop.name],
    })),
  };
}

// ---------------------------------------------------------------------------
// action_show_product_value (:90-98)
// ---------------------------------------------------------------------------

/** The window action `action_show_product_value` returns. */
export interface ProductValueAction {
  readonly type: 'ir.actions.act_window';
  readonly name: string;
  readonly res_model: 'product.value';
  readonly res_id: bigint;
  readonly view_mode: 'form';
}

/**
 * `action_show_product_value` (:90-98): the form action of `product.value`
 * whose id is `self.product_value_id.id`. The translated label is a parameter;
 * `ensure_one()` and the view rendering are the caller's.
 */
export function buildProductValueAction(
  productValueId: bigint,
  name = 'Product Value',
): ProductValueAction {
  return {
    type: 'ir.actions.act_window',
    name,
    res_model: 'product.value',
    res_id: productValueId,
    view_mode: 'form',
  };
}
