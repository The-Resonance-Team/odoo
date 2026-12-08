import { describe, expect, test } from 'bun:test';

import type { UnitOfMeasure } from '@odoo/addon-uom';

import { computeWorkorderState, type WorkorderStateInput } from '../index';

// Odoo 20 source: odoo-old/addons/mrp/models/mrp_workorder.py:163-176.
// Odoo case: mrp/tests/test_order.py:2398-2415 (the first workorder is always
// ready, the next one is blocked until it is done).

const unit: UnitOfMeasure = { id: 1n, factor: 1, relativeFactor: 1 };

function stateInput(overrides: Partial<WorkorderStateInput> = {}): WorkorderStateInput {
  return {
    state: 'ready',
    uom: unit,
    digits: 2,
    qtyReady: 0,
    qtyRemaining: 1,
    qtyProduced: 0,
    blockedByStates: [],
    bomContinuous: false,
    ...overrides,
  };
}

describe('computeWorkorderState (_compute_state mrp_workorder.py:163-176)', () => {
  test('without a unit the state is left untouched', () => {
    expect(computeWorkorderState(stateInput({ uom: null, state: 'blocked', qtyProduced: 5 }))).toBe(
      'blocked',
    );
  });

  test('only blocked and ready are recomputed', () => {
    for (const state of ['progress', 'done', 'cancel'] as const) {
      expect(
        computeWorkorderState(stateInput({ state, qtyProduced: 5, blockedByStates: ['ready'] })),
      ).toBe(state);
    }
  });

  test('producing on a non-blocked workorder moves it to progress', () => {
    expect(computeWorkorderState(stateInput({ state: 'ready', qtyProduced: 1 }))).toBe('progress');
  });

  test('a blocked workorder never jumps to progress on produced quantity', () => {
    // No blockers: the fallthrough makes it ready, not progress.
    expect(computeWorkorderState(stateInput({ state: 'blocked', qtyProduced: 1 }))).toBe('ready');
    expect(
      computeWorkorderState(
        stateInput({ state: 'blocked', qtyProduced: 1, blockedByStates: ['ready'] }),
      ),
    ).toBe('blocked');
  });

  test('without blockers the workorder is ready', () => {
    expect(computeWorkorderState(stateInput())).toBe('ready');
  });

  test('a pending blocker keeps the workorder blocked', () => {
    expect(computeWorkorderState(stateInput({ blockedByStates: ['ready'] }))).toBe('blocked');
    expect(computeWorkorderState(stateInput({ blockedByStates: ['progress'] }))).toBe('blocked');
    expect(computeWorkorderState(stateInput({ blockedByStates: ['blocked'] }))).toBe('blocked');
  });

  test('every blocker done or cancelled makes it ready', () => {
    expect(computeWorkorderState(stateInput({ blockedByStates: ['done', 'cancel'] }))).toBe(
      'ready',
    );
  });

  test('one pending blocker among finished ones keeps it blocked', () => {
    expect(computeWorkorderState(stateInput({ blockedByStates: ['done', 'ready'] }))).toBe(
      'blocked',
    );
  });

  test('a continuous production with ready quantity is ready despite blockers', () => {
    expect(
      computeWorkorderState(
        stateInput({ blockedByStates: ['ready'], bomContinuous: true, qtyReady: 1 }),
      ),
    ).toBe('ready');
  });

  test('a full ready quantity is ready only on a continuous production', () => {
    const input = stateInput({ blockedByStates: ['ready'], qtyReady: 5, qtyRemaining: 5 });
    expect(computeWorkorderState({ ...input, bomContinuous: true })).toBe('ready');
    expect(computeWorkorderState({ ...input, bomContinuous: false })).toBe('blocked');
  });

  test('a partial ready quantity does not unblock a non-continuous production', () => {
    expect(
      computeWorkorderState(
        stateInput({ blockedByStates: ['ready'], qtyReady: 2, qtyRemaining: 5 }),
      ),
    ).toBe('blocked');
  });

  test('the ready comparison uses the Product Unit precision', () => {
    // 0.004 is 0 at 2 digits, 0.005 rounds HALF-UP to 0.01 and is positive.
    const input = stateInput({ blockedByStates: ['ready'], bomContinuous: true });
    expect(computeWorkorderState({ ...input, qtyReady: 0.004 })).toBe('blocked');
    expect(computeWorkorderState({ ...input, qtyReady: 0.005 })).toBe('ready');
  });
});
