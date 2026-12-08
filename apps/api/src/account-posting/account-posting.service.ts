import { Injectable } from '@nestjs/common';
import {
  planMoveTransition,
  type MoveAction,
  type MoveState,
  type MoveTransition,
} from '@odoo/addon-account';
import {
  canPostEntry,
  canResetToDraft,
  canReverseEntry,
  type AccessDecision,
  type Principal,
} from '@odoo/pkg-access';

/** The move facts the posting policy needs: its state and its company. */
export interface PostingMove {
  readonly state: MoveState;
  readonly companyId: bigint;
}

/**
 * Posting service: the one place that turns a Principal into the authorization
 * decision the pure addon-account state machine consumes (ADR 0016). It
 * registers no controller and exposes no HTTP route in this slice.
 */
@Injectable()
export class AccountPostingService {
  /**
   * The policy decision for one action, scoped to the move's company. A
   * posted move is cancelled through Odoo's reset-then-cancel
   * (`button_cancel`, account_move.py:7169-7177, calls `button_draft`), so
   * cancelling a posted move needs resetToDraft; cancelling a draft is an
   * ordinary write and needs postEntry. The exact Odoo per-action group
   * semantics are still unknown (ADR 0016).
   */
  authorize(principal: Principal, move: PostingMove, action: MoveAction): AccessDecision {
    switch (action) {
      case 'post':
        return canPostEntry(principal, move.companyId);
      case 'resetToDraft':
        return canResetToDraft(principal, move.companyId);
      case 'reverse':
        return canReverseEntry(principal, move.companyId);
      case 'cancel':
        return move.state === 'posted'
          ? canResetToDraft(principal, move.companyId)
          : canPostEntry(principal, move.companyId);
    }
  }

  /** Plans a transition, enforcing the policy decision in the state machine. */
  plan(principal: Principal, move: PostingMove, action: MoveAction): MoveTransition {
    return planMoveTransition({
      state: move.state,
      action,
      authorization: this.authorize(principal, move, action),
    });
  }
}
