// Pure ports of Odoo 20 purchase_alternative warning wizard decisions.
// Source: odoo-old/addons/purchase_alternative/wizard/purchase_alternative_warning.py
//   action_keep_alternatives   :13-14
//   action_cancel_alternatives :16-19
//   _action_done               :21-22

import { isOpenAlternativeState } from './selection';

export interface WarningOrder {
  readonly id: number;
  readonly state: string;
}

export interface AlternativeWarningPlan {
  /** Orders the wizard confirms through button_confirm. */
  readonly confirmPoIds: readonly number[];
  /** Orders the wizard cancels through button_cancel. */
  readonly cancelPoIds: readonly number[];
  /** The context button_confirm runs with, skipping the alternative check. */
  readonly context: { readonly skip_alternative_check: true };
}

/**
 * action_cancel_alternatives (purchase_alternative_warning.py:16-19): open
 * alternatives that are not among the orders being confirmed. Odoo filters
 * them defensively because a PO can be in both fields when forced.
 */
export function selectAlternativeOrderIdsToCancel(
  alternatives: readonly WarningOrder[],
  poIds: readonly number[],
): number[] {
  const own = new Set(poIds);
  return alternatives
    .filter((order) => isOpenAlternativeState(order.state) && !own.has(order.id))
    .map((order) => order.id);
}

const SKIP_CHECK_CONTEXT = { skip_alternative_check: true } as const;

/** action_keep_alternatives (purchase_alternative_warning.py:13-14): confirm, cancel nothing. */
export function planKeepAlternatives(poIds: readonly number[]): AlternativeWarningPlan {
  return { confirmPoIds: [...poIds], cancelPoIds: [], context: SKIP_CHECK_CONTEXT };
}

export interface CancelAlternativesInput {
  readonly alternatives: readonly WarningOrder[];
  readonly poIds: readonly number[];
}

/** action_cancel_alternatives (purchase_alternative_warning.py:16-19): cancel the open alternatives, then confirm. */
export function planCancelAlternatives(input: CancelAlternativesInput): AlternativeWarningPlan {
  return {
    confirmPoIds: [...input.poIds],
    cancelPoIds: selectAlternativeOrderIdsToCancel(input.alternatives, input.poIds),
    context: SKIP_CHECK_CONTEXT,
  };
}
