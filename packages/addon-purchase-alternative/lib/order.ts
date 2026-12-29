// Pure ports of Odoo 20 purchase_alternative purchase.order decisions.
// Source: odoo-old/addons/purchase_alternative/models/purchase.py
//   button_confirm               :31-46
//   action_create_alternative    :84-94
//   action_compare_alternative_lines :96-111
//   _merge_po_post_process       :165-169
//
// The functions return plain plans and action dictionaries. Resolving xmlids
// to view ids, merging the caller context and running the actions stay with
// the caller.

import {
  ALTERNATIVE_WARNING_TITLE,
  COMPARE_LINES_ACTION_NAME,
  CREATE_ALTERNATIVE_ACTION_NAME,
  isOpenAlternativeState,
  type DomainLeaf,
} from './selection';

export interface AlternativeOrderState {
  readonly id: number;
  readonly state: string;
}

/**
 * button_confirm (purchase.py:33-35): the alternative POs still open, excluding
 * the orders being confirmed.
 */
export function selectOpenAlternativeOrderIds(
  orders: readonly AlternativeOrderState[],
  ownIds: readonly number[],
): number[] {
  const own = new Set(ownIds);
  return orders
    .filter((order) => isOpenAlternativeState(order.state) && !own.has(order.id))
    .map((order) => order.id);
}

export interface AlternativeConfirmInput {
  readonly alternativeOrders: readonly AlternativeOrderState[];
  readonly ownIds: readonly number[];
  readonly skipAlternativeCheck: boolean;
}

export interface AlternativeConfirmAction {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly viewMode: 'form';
  readonly resModel: 'purchase.alternative.warning';
  readonly target: 'new';
  readonly context: {
    readonly default_alternative_po_ids: readonly number[];
    readonly default_po_ids: readonly number[];
  };
}

/**
 * button_confirm (purchase.py:31-46): opens the warning wizard when an
 * alternative is still open, unless the check is skipped or there is none.
 */
export function planAlternativeConfirm(
  input: AlternativeConfirmInput,
): AlternativeConfirmAction | null {
  if (input.alternativeOrders.length === 0 || input.skipAlternativeCheck) return null;
  const alternativePoIds = selectOpenAlternativeOrderIds(input.alternativeOrders, input.ownIds);
  if (alternativePoIds.length === 0) return null;
  return {
    name: ALTERNATIVE_WARNING_TITLE,
    type: 'ir.actions.act_window',
    viewMode: 'form',
    resModel: 'purchase.alternative.warning',
    target: 'new',
    context: {
      default_alternative_po_ids: alternativePoIds,
      default_po_ids: [...input.ownIds],
    },
  };
}

export interface CreateAlternativeAction {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly viewMode: 'form';
  readonly resModel: 'purchase.alternative.create';
  /** Xmlid the caller resolves to a view id. */
  readonly viewRef: 'purchase_alternative.purchase_alternative_create_form';
  readonly target: 'new';
  readonly context: { readonly default_origin_po_id: number };
}

/**
 * action_create_alternative (purchase.py:84-94): the wizard action, with the
 * origin PO defaulted in the context.
 */
export function buildCreateAlternativeAction(originPoId: number): CreateAlternativeAction {
  return {
    name: CREATE_ALTERNATIVE_ACTION_NAME,
    type: 'ir.actions.act_window',
    viewMode: 'form',
    resModel: 'purchase.alternative.create',
    viewRef: 'purchase_alternative.purchase_alternative_create_form',
    target: 'new',
    context: { default_origin_po_id: originPoId },
  };
}

export interface CompareAlternativeLinesAction {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly viewMode: 'list';
  readonly resModel: 'purchase.order.line';
  /** Xmlid the caller resolves to a view id. */
  readonly viewRef: 'purchase_alternative.purchase_order_line_view_compare_list';
  readonly domain: readonly DomainLeaf[];
  readonly context: {
    readonly search_default_groupby_product: true;
    readonly purchase_order_id: number;
  };
}

export interface CompareAlternativeLinesInput {
  readonly orderId: number;
  readonly alternativeIds: readonly number[];
}

/**
 * action_compare_alternative_lines (purchase.py:96-111): the compare list
 * action over the order and its alternatives, grouped by product and without
 * display lines.
 */
export function buildCompareAlternativeLinesAction(
  input: CompareAlternativeLinesInput,
): CompareAlternativeLinesAction {
  const orderIds = [...new Set([input.orderId, ...input.alternativeIds])];
  return {
    name: COMPARE_LINES_ACTION_NAME,
    type: 'ir.actions.act_window',
    viewMode: 'list',
    resModel: 'purchase.order.line',
    viewRef: 'purchase_alternative.purchase_order_line_view_compare_list',
    domain: [
      ['order_id', 'in', orderIds],
      ['display_type', '=', false],
    ],
    context: {
      search_default_groupby_product: true,
      purchase_order_id: input.orderId,
    },
  };
}

/**
 * _merge_po_post_process (purchase.py:165-169): the alternatives of the merged
 * RFQs join the target's alternatives.
 */
export function computeMergedAlternativeIds(
  currentIds: readonly number[],
  rfqAlternativeIds: readonly number[],
): number[] {
  return [...new Set([...currentIds, ...rfqAlternativeIds])];
}
