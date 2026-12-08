import { describe, expect, test } from 'bun:test';

import {
  checkMoveEdit,
  planMoveTransition,
  reverseMoveType,
  type MoveAction,
  type MoveAuthorization,
  type MoveState,
  type MoveType,
} from '../index';

// Odoo 20 source: odoo-old/addons/account/models/account_move.py
// (_post :6218, action_post :6920, button_draft :7019, button_cancel :7169,
// _reverse_moves :5938, TYPE_REVERSE_MAP :66-74, write :4024).

const ALLOW: MoveAuthorization = { allowed: true };
const DENY: MoveAuthorization = { allowed: false, reason: 'missing_capability' };

const STATES: readonly MoveState[] = ['draft', 'posted', 'cancel'];
const ACTIONS: readonly MoveAction[] = ['post', 'resetToDraft', 'cancel', 'reverse'];

const LEGAL: Readonly<Record<MoveState, readonly MoveAction[]>> = {
  draft: ['post', 'cancel'],
  posted: ['resetToDraft', 'cancel', 'reverse'],
  cancel: ['resetToDraft'],
};

const LEGAL_TRANSITIONS: readonly (readonly [MoveState, MoveAction])[] = STATES.flatMap((state) =>
  LEGAL[state].map((action) => [state, action] as const),
);

const TRANSITION_TARGETS: readonly (readonly [MoveState, MoveAction, MoveState, 'draft' | null])[] =
  [
    ['draft', 'post', 'posted', null],
    ['draft', 'cancel', 'cancel', null],
    ['posted', 'resetToDraft', 'draft', null],
    ['posted', 'cancel', 'cancel', null],
    ['posted', 'reverse', 'posted', 'draft'],
    ['cancel', 'resetToDraft', 'draft', null],
  ];

describe('planMoveTransition', () => {
  for (const state of STATES) {
    for (const action of ACTIONS) {
      const legal = LEGAL[state].includes(action);
      test(`${state} + ${action} is ${legal ? 'allowed' : 'rejected as illegal'}`, () => {
        const plan = planMoveTransition({ state, action, authorization: ALLOW });
        if (legal) {
          expect(plan.allowed).toBe(true);
        } else {
          expect(plan).toEqual({
            allowed: false,
            action,
            from: state,
            reason: 'illegal_transition',
          });
        }
      });
    }
  }

  test('every legal transition has the expected target state', () => {
    for (const [state, action, to, reversalState] of TRANSITION_TARGETS) {
      expect(planMoveTransition({ state, action, authorization: ALLOW })).toEqual({
        allowed: true,
        action,
        from: state,
        to,
        reversalState,
      });
    }
  });

  test('a denied decision rejects every legal transition', () => {
    for (const [state, action] of LEGAL_TRANSITIONS) {
      expect(planMoveTransition({ state, action, authorization: DENY })).toEqual({
        allowed: false,
        action,
        from: state,
        reason: 'not_authorized',
      });
    }
  });

  test('an illegal transition stays illegal even with an allowed decision', () => {
    expect(planMoveTransition({ state: 'posted', action: 'post', authorization: ALLOW })).toEqual({
      allowed: false,
      action: 'post',
      from: 'posted',
      reason: 'illegal_transition',
    });
  });

  test('reverse keeps the original posted and creates a draft reversal', () => {
    expect(
      planMoveTransition({ state: 'posted', action: 'reverse', authorization: ALLOW }),
    ).toEqual({
      allowed: true,
      action: 'reverse',
      from: 'posted',
      to: 'posted',
      reversalState: 'draft',
    });
  });
});

describe('checkMoveEdit', () => {
  test('a draft move is editable', () => {
    expect(checkMoveEdit({ state: 'draft', changedFields: ['date', 'line_ids'] })).toEqual({
      editable: true,
    });
  });

  test('a posted move rejects every edit and names the fields', () => {
    expect(checkMoveEdit({ state: 'posted', changedFields: ['date', 'partner_id'] })).toEqual({
      editable: false,
      state: 'posted',
      reason: 'posted_move_immutable',
      fields: ['date', 'partner_id'],
    });
  });

  test('a cancelled move is readonly too', () => {
    expect(checkMoveEdit({ state: 'cancel', changedFields: ['ref'] })).toEqual({
      editable: false,
      state: 'cancel',
      reason: 'cancelled_move_immutable',
      fields: ['ref'],
    });
  });

  test('an empty write is a no-op on every state', () => {
    for (const state of STATES) {
      expect(checkMoveEdit({ state, changedFields: [] })).toEqual({ editable: true });
    }
  });
});

describe('reverseMoveType', () => {
  const CASES: readonly (readonly [MoveType, MoveType])[] = [
    ['entry', 'entry'],
    ['out_invoice', 'out_refund'],
    ['out_refund', 'out_invoice'],
    ['in_invoice', 'in_refund'],
    ['in_refund', 'in_invoice'],
    ['out_receipt', 'out_refund'],
    ['in_receipt', 'in_refund'],
  ];

  for (const [moveType, expected] of CASES) {
    test(`${moveType} reverses to ${expected}`, () => {
      expect(reverseMoveType(moveType)).toBe(expected);
    });
  }
});
