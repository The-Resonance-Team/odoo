// Pure port of the purchase.order grid application (`_apply_grid`,
// purchase.py:34-113). The ORM writes, product variant creation, the
// ValidationError and `_product_id_change` stay in the caller.
//
// Sources:
//   odoo-old/addons/purchase_product_matrix/models/purchase.py:34-113

import { pythonSum } from '@odoo/pkg-tax/python-sum';

import type { GridPayload } from './grid';

/** One product.template.attribute.value of a matrix cell. */
export interface GridAttributeValue {
  readonly id: number;
  /** attribute_id.create_variant. */
  readonly createVariant: 'always' | 'dynamic' | 'no_variant';
}

/** A purchase.order.line as the grid sees it. */
export interface GridOrderLine {
  readonly id: number;
  readonly productId: number;
  readonly productQty: number;
  /** product_no_variant_attribute_value_ids, as ids. */
  readonly noVariantAttributeValueIds: readonly number[];
}

export interface ResolvedGridCell {
  /** product_template._create_product_variant(combination).id */
  readonly productId: number;
  /** product.template.attribute.value browse(cell['ptav_ids']). */
  readonly combination: readonly GridAttributeValue[];
}

export interface GridApplicationInput {
  /** json.loads(self.grid), already decoded. */
  readonly payload: GridPayload;
  /** self.state. */
  readonly state: string;
  /** self.order_line, in recordset order. */
  readonly orderLines: readonly GridOrderLine[];
  /** purchase.order.line default_get values. */
  readonly defaultLineValues: Readonly<Record<string, unknown>>;
  /** Resolves one change's ptav ids to its combination and its variant. */
  readonly resolveCell: (ptavIds: readonly number[]) => ResolvedGridCell;
}

/** The ValidationError msgid raised for a product on several lines (:85). */
export const MULTIPLE_PURCHASE_LINES_ERROR =
  'You cannot change the quantity of a product present in multiple purchase lines.';

export interface GridRemoveLinesAction {
  readonly type: 'removeLines';
  readonly lineIds: readonly number[];
}

export interface GridZeroLinesAction {
  readonly type: 'zeroLines';
  readonly lineIds: readonly number[];
}

export interface GridSetQuantityAction {
  readonly type: 'setQuantity';
  readonly lineId: number;
  readonly qty: number;
}

export interface GridCreateLineAction {
  readonly type: 'createLine';
  /** The (0, 0, values) command's values, with Odoo field names. */
  readonly values: Readonly<Record<string, unknown>>;
}

export type GridApplicationAction =
  | GridRemoveLinesAction
  | GridZeroLinesAction
  | GridSetQuantityAction
  | GridCreateLineAction;

export interface GridApplicationPlan {
  /** The actions of the applied cells, in cell order. */
  readonly actions: readonly GridApplicationAction[];
  /** product_ids, sorted; Odoo keeps a set for membership only. */
  readonly changedProductIds: readonly number[];
  /** The ValidationError message, or null when the grid applies cleanly. */
  readonly error: string | null;
}

/** Many2many equality: Odoo compares recordset ids, we compare id sets. */
function sameIds(left: readonly number[], right: readonly number[]): boolean {
  if (left.length !== right.length) return false;
  const sortedLeft = [...left].sort((first, second) => first - second);
  const sortedRight = [...right].sort((first, second) => first - second);
  return sortedLeft.every((id, index) => id === sortedRight[index]);
}

/**
 * _apply_grid (:34-113): one plan action per dirty cell whose quantity differs
 * from the lines' current total. Zeroing a line removes it on a draft or sent
 * order and sets its quantity to zero otherwise; changing the quantity of a
 * product spread over several lines is the ValidationError.
 */
export function planGridApplication(input: GridApplicationInput): GridApplicationPlan {
  const actions: GridApplicationAction[] = [];
  const productIds = new Set<number>();
  let lineDefaults: Record<string, unknown> | null = null;

  for (const change of input.payload.changes) {
    const { productId, combination } = input.resolveCell(change.ptavIds);
    const noVariantIds = combination
      .filter((attributeValue) => attributeValue.createVariant === 'no_variant')
      .map((attributeValue) => attributeValue.id);
    const orderLines = input.orderLines.filter(
      (line) =>
        line.productId === productId && sameIds(line.noVariantAttributeValueIds, noVariantIds),
    );

    const oldQty = pythonSum(orderLines.map((line) => line.productQty));
    const diff = change.qty - oldQty;
    if (diff === 0) continue;

    productIds.add(productId);

    if (orderLines.length > 0) {
      if (change.qty === 0) {
        const lineIds = orderLines.map((line) => line.id);
        if (input.state === 'draft' || input.state === 'sent') {
          actions.push({ type: 'removeLines', lineIds });
        } else {
          actions.push({ type: 'zeroLines', lineIds });
        }
      } else if (orderLines.length > 1) {
        return {
          actions,
          changedProductIds: [...productIds].sort((first, second) => first - second),
          error: MULTIPLE_PURCHASE_LINES_ERROR,
        };
      } else {
        actions.push({ type: 'setQuantity', lineId: orderLines[0].id, qty: change.qty });
      }
    } else {
      if (lineDefaults === null) {
        lineDefaults = { ...input.defaultLineValues };
        if (input.payload.sequence !== null) lineDefaults.sequence = input.payload.sequence;
      }
      actions.push({
        type: 'createLine',
        values: {
          ...lineDefaults,
          product_id: productId,
          product_qty: change.qty,
          product_no_variant_attribute_value_ids: [...noVariantIds],
        },
      });
    }
  }

  return {
    actions,
    changedProductIds: [...productIds].sort((first, second) => first - second),
    error: null,
  };
}
