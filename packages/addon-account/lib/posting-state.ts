// Pure posting state machine for account.move: draft -> posted,
// posted -> draft (reset), posted -> cancel and reverse (posted -> new draft
// reversal move), plus the immutable-move edit rule.
//
// Authorization is an input decision, never a dependency: this module does not
// import pkg-access. apps/api computes the decision with the policy package
// (ADR 0016) and hands it to the transition.
//
// Sources: odoo-old/addons/account/models/account_move.py
//   _post        :6218   action_post :6920
//   button_draft :7019   button_cancel :7169
//   _reverse_moves :5938  TYPE_REVERSE_MAP :66-74
//   write        :4024   _is_readonly :3090-3091

import type { MoveState, MoveType } from './types';

/**
 * The already-computed authorization decision for one action (ADR 0016).
 * It is structurally the pkg-access `AccessDecision`, so the service can pass
 * one through without addon-account depending on pkg-access.
 */
export type MoveAuthorization =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason?: string };

/** The account.move actions governed by the posting state machine. */
export type MoveAction = 'post' | 'resetToDraft' | 'cancel' | 'reverse';

/** Why a transition was rejected. */
export type MoveTransitionRejection = 'illegal_transition' | 'not_authorized';

export interface MoveTransitionInput {
  /** move.state before the action. */
  readonly state: MoveState;
  readonly action: MoveAction;
  /** The decision computed for this action and company; never assumed. */
  readonly authorization: MoveAuthorization;
}

export type MoveTransition =
  | {
      readonly allowed: true;
      readonly action: MoveAction;
      readonly from: MoveState;
      /** The original move's state after the action. */
      readonly to: MoveState;
      /** For reverse: the new reversal move's state; null otherwise. */
      readonly reversalState: 'draft' | null;
    }
  | {
      readonly allowed: false;
      readonly action: MoveAction;
      readonly from: MoveState;
      readonly reason: MoveTransitionRejection;
    };

interface TransitionRule {
  readonly to: MoveState;
  readonly reversalState: 'draft' | null;
}

/**
 * The legal state graph, following Odoo's buttons:
 * - action_post posts a draft; `_post` rejects any move already posted or
 *   cancelled (:6305-6307).
 * - button_draft resets a posted or cancelled move to draft (:7019-7021).
 * - button_cancel cancels a draft, and resets a posted move to draft first
 *   (:7171-7177).
 * - _reverse_moves copies a posted move into a new draft reversal (:5938).
 * Reverse is restricted to posted moves by this slice's scope.
 */
const TRANSITIONS: Readonly<
  Record<MoveState, Readonly<Partial<Record<MoveAction, TransitionRule>>>>
> = {
  draft: {
    post: { to: 'posted', reversalState: null },
    cancel: { to: 'cancel', reversalState: null },
  },
  posted: {
    resetToDraft: { to: 'draft', reversalState: null },
    cancel: { to: 'cancel', reversalState: null },
    reverse: { to: 'posted', reversalState: 'draft' },
  },
  cancel: {
    resetToDraft: { to: 'draft', reversalState: null },
  },
};

/**
 * Plans one posting action. The state graph is checked first, so an action
 * that is illegal from a state is `illegal_transition` even with an allowed
 * authorization; a legal action is then rejected when the decision denies it.
 */
export function planMoveTransition(input: MoveTransitionInput): MoveTransition {
  const rule = TRANSITIONS[input.state][input.action];
  if (!rule) {
    return {
      allowed: false,
      action: input.action,
      from: input.state,
      reason: 'illegal_transition',
    };
  }
  if (!input.authorization.allowed) {
    return {
      allowed: false,
      action: input.action,
      from: input.state,
      reason: 'not_authorized',
    };
  }
  return {
    allowed: true,
    action: input.action,
    from: input.state,
    to: rule.to,
    reversalState: rule.reversalState,
  };
}

export interface MoveEditInput {
  /** move.state when the write happens. */
  readonly state: MoveState;
  /** Names of the fields the caller wants to change. */
  readonly changedFields: readonly string[];
}

export type MoveEditDecision =
  | { readonly editable: true }
  | {
      readonly editable: false;
      readonly state: MoveState;
      readonly reason: 'posted_move_immutable' | 'cancelled_move_immutable';
      readonly fields: readonly string[];
    };

/**
 * ADR 0016: a posted move is immutable. Only reverse or reset-to-draft, which
 * are transitions with their own capability, may change it; every other edit
 * is rejected. A cancelled move is readonly in Odoo too (`_is_readonly`,
 * :3090-3091). An empty write is a no-op and allowed, like Odoo's early return
 * in `write` (:4025-4026).
 *
 * Intentional difference: Odoo's write still accepts some non-accounting
 * fields on a posted move and applies record rules; the rewrite rejects every
 * field edit in the service layer (docs/diff/account-posting.md).
 */
export function checkMoveEdit(input: MoveEditInput): MoveEditDecision {
  if (input.changedFields.length === 0 || input.state === 'draft') {
    return { editable: true };
  }
  return {
    editable: false,
    state: input.state,
    reason: input.state === 'posted' ? 'posted_move_immutable' : 'cancelled_move_immutable',
    fields: [...input.changedFields],
  };
}

/**
 * TYPE_REVERSE_MAP (account_move.py:66-74): the move type of the reversal
 * created by `_reverse_moves`. Receipts reverse into refunds.
 */
export function reverseMoveType(moveType: MoveType): MoveType {
  switch (moveType) {
    case 'entry':
      return 'entry';
    case 'out_invoice':
      return 'out_refund';
    case 'out_refund':
      return 'out_invoice';
    case 'in_invoice':
      return 'in_refund';
    case 'in_refund':
      return 'in_invoice';
    case 'out_receipt':
      return 'out_refund';
    case 'in_receipt':
      return 'in_refund';
  }
}
