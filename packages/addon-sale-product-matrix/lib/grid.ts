// Pure port of the Odoo 20 `sale_product_matrix` sale order grid onchanges
// (`models/sale_order.py`): the local grid JSON storage and the cell changes
// applied to the order lines. Recordsets, `default_get`, product variant
// creation and writes stay with the caller.
//
// Source: odoo-old/addons/sale_product_matrix/models/sale_order.py:26-133

import { pythonSum } from '@odoo/pkg-tax/python-sum';

import type { TemplateMatrix } from '@odoo/addon-product-matrix';

/** `grid_update` default (`:28`). */
export const GRID_UPDATE_DEFAULT = false;

/** `attribute_id.create_variant` values the combination split reads. */
export type AttributeCreateVariant = 'always' | 'dynamic' | 'no_variant';

/** The attribute-value fields a combination value exposes to the grid. */
export interface CombinationAttributeValue {
  readonly id: number;
  /** `attribute_id.create_variant`. */
  readonly createVariant: AttributeCreateVariant;
}

/**
 * `combination - combination._without_no_variant_attributes()` (`:57-59`):
 * the recordset difference keeps the combination order, so each part is a
 * filtered list of the same order, not a set.
 */
export function splitCombination(combination: readonly CombinationAttributeValue[]): {
  readonly variantAttributeValueIds: readonly number[];
  readonly noVariantAttributeValueIds: readonly number[];
} {
  return {
    variantAttributeValueIds: combination
      .filter((value) => value.createVariant !== 'no_variant')
      .map((value) => value.id),
    noVariantAttributeValueIds: combination
      .filter((value) => value.createVariant === 'no_variant')
      .map((value) => value.id),
  };
}

/** One changed cell of the matrix dialog. */
export interface GridCellChange {
  readonly ptavIds: readonly number[];
  readonly qty: number;
}

/** The JSON payload the matrix dialog writes into `grid` (`product_matrix_dialog.js`). */
export interface GridPayload {
  readonly productTemplateId: number;
  readonly changes: readonly GridCellChange[];
  readonly sequence?: number | null;
}

interface RawGridPayload {
  readonly product_template_id: number;
  readonly changes: readonly { readonly ptav_ids: readonly number[]; readonly qty: number }[];
  readonly sequence?: number | null;
}

/**
 * `json.loads(self.grid)` (`:49`). Odoo validates nothing; the only rewrite is
 * the dialog's snake_case keys into the camelCase payload.
 */
export function parseGrid(grid: string): GridPayload {
  const raw = JSON.parse(grid) as RawGridPayload;
  return {
    productTemplateId: raw.product_template_id,
    changes: raw.changes.map((change) => ({ ptavIds: change.ptav_ids, qty: change.qty })),
    ...(raw.sequence === undefined ? {} : { sequence: raw.sequence }),
  };
}

/**
 * `json.dumps(matrix)` (`:43`). The value round-trips, but the formatting is
 * JavaScript's: Python writes `", "`/`": "` separators, escapes non-ASCII and
 * accepts NaN/Infinity, while JSON.stringify writes compact ASCII and turns
 * non-finite numbers into null. `_apply_grid` parses the string again, so the
 * difference is not observable to it.
 */
export function encodeGrid(matrix: TemplateMatrix): string {
  return JSON.stringify(matrix);
}

/** What `_set_grid_up` writes into the two local fields. */
export interface GridLoadPlan {
  readonly gridUpdate: false;
  readonly grid: string;
}

/**
 * `_set_grid_up` (`:37-43`): with a template selected, keep `grid_update`
 * false and store the matrix as JSON; without one, change nothing.
 */
export function planGridLoad(
  templateId: number | null | undefined,
  matrix: TemplateMatrix,
): GridLoadPlan | null {
  if (templateId == null) return null;
  return { gridUpdate: GRID_UPDATE_DEFAULT, grid: encodeGrid(matrix) };
}

/** The sale order line fields `_apply_grid` reads. */
export interface GridOrderLine {
  readonly id: number;
  /** `product_id.id`. */
  readonly productId: number;
  /** `product_no_variant_attribute_value_ids.ids`, in recordset order. */
  readonly noVariantAttributeValueIds: readonly number[];
  /** `product_uom_qty`. */
  readonly productUomQty: number;
  /** `combo_item_id`; an empty many2one is null. */
  readonly comboItemId: number | null;
}

/** The values of one new sale line; the caller merges `default_get` under them. */
export interface GridNewLineValues {
  readonly productId: number;
  readonly productUomQty: number;
  readonly noVariantAttributeValueIds: readonly number[];
  /** `grid.sequence` when it is not None (`:119-120`). */
  readonly sequence?: number;
}

/** One planned write on the order lines, in cell order. */
export type GridLineAction =
  | { readonly type: 'remove'; readonly lineIds: readonly number[] }
  | {
      readonly type: 'updateQuantity';
      readonly lineIds: readonly number[];
      readonly productUomQty: number;
    }
  | { readonly type: 'create'; readonly values: GridNewLineValues };

/** `ValidationError` of `_apply_grid` (`:101-107`). */
export class MultipleSaleLinesError extends Error {
  constructor() {
    super('You cannot change the quantity of a product present in multiple sale lines.');
    this.name = 'MultipleSaleLinesError';
  }
}

export interface GridApplicationInput {
  /** `sale.order.state`. */
  readonly state: string;
  /** `self.order_line`, in record order. */
  readonly orderLines: readonly GridOrderLine[];
  readonly changes: readonly GridCellChange[];
  /** `Attrib.browse(ptavId)`, called in the cell's `ptav_ids` order. */
  readonly resolveAttributeValue: (ptavId: number) => CombinationAttributeValue;
  /** `product_template._create_product_variant(combination)`; the ORM is the caller's. */
  readonly createProductVariant: (combinationValueIds: readonly number[]) => number;
  /** `grid.get('sequence')`. */
  readonly sequence?: number | null;
}

/** Python list equality: the ids compare in order, as Odoo's recordset ids do. */
function sameIds(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

/**
 * `_apply_grid` (`:45-133`): for each changed cell, match the order lines of
 * the created variant with the same no-variant values and no combo item, then
 * plan a removal, a quantity write or a new line. Throws where Odoo raises.
 */
export function planGridApplication(input: GridApplicationInput): readonly GridLineAction[] {
  const actions: GridLineAction[] = [];
  for (const cell of input.changes) {
    const combination = cell.ptavIds.map(input.resolveAttributeValue);
    const { noVariantAttributeValueIds } = splitCombination(combination);
    const productId = input.createProductVariant(cell.ptavIds);
    const orderLines = input.orderLines.filter(
      (line) =>
        line.productId === productId &&
        sameIds(line.noVariantAttributeValueIds, noVariantAttributeValueIds) &&
        line.comboItemId == null,
    );

    const oldQty = pythonSum(orderLines.map((line) => line.productUomQty));
    const qty = cell.qty;
    const diff = qty - oldQty;
    if (diff === 0) continue;

    if (orderLines.length > 0) {
      if (qty === 0) {
        if (input.state === 'draft' || input.state === 'sent') {
          actions.push({ type: 'remove', lineIds: orderLines.map((line) => line.id) });
        } else {
          actions.push({
            type: 'updateQuantity',
            lineIds: orderLines.map((line) => line.id),
            productUomQty: 0,
          });
        }
      } else {
        if (orderLines.length > 1) throw new MultipleSaleLinesError();
        actions.push({
          type: 'updateQuantity',
          lineIds: [orderLines[0]!.id],
          productUomQty: qty,
        });
      }
    } else {
      actions.push({
        type: 'create',
        values: {
          productId,
          productUomQty: qty,
          noVariantAttributeValueIds,
          ...(input.sequence != null ? { sequence: input.sequence } : {}),
        },
      });
    }
  }
  return actions;
}
