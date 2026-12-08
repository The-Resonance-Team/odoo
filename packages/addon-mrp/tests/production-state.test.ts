// Odoo 20 source: odoo-old/addons/mrp/models/mrp_production.py:607-633
// (_compute_state). Observed states in the Odoo tests: test_order.py:110-136
// (draft then confirmed), test_cancel_mo.py:29-34 and 96-97 (cancel),
// test_cancel_mo.py:114 (done), test_order.py:2913-2982 (progress, to_close).
import { describe, expect, test } from 'bun:test';

import { computeProductionState } from '../index';

import type { ProductionStateInput } from '../index';

const input = (overrides: Partial<ProductionStateInput> = {}): ProductionStateInput => ({
  state: 'confirmed',
  hasUom: true,
  isPersisted: true,
  rawMoves: [],
  finishedMoves: [],
  workorderStates: [],
  ...overrides,
});

describe('computeProductionState (mrp_production.py:607-633)', () => {
  test('a production without state, UoM or identity is draft', () => {
    expect(computeProductionState(input({ state: null }))).toBe('draft');
    expect(computeProductionState(input({ hasUom: false }))).toBe('draft');
    expect(computeProductionState(input({ isPersisted: false }))).toBe('draft');
  });

  test('a cancelled production stays cancel', () => {
    expect(computeProductionState(input({ state: 'cancel' }))).toBe('cancel');
  });

  test('all finished moves cancelled makes the production cancel', () => {
    expect(
      computeProductionState(input({ finishedMoves: [{ state: 'cancel' }, { state: 'cancel' }] })),
    ).toBe('cancel');
  });

  test('one finished move not cancelled does not cancel the production', () => {
    expect(
      computeProductionState(input({ finishedMoves: [{ state: 'cancel' }, { state: 'done' }] })),
    ).toBe('confirmed');
  });

  test('all raw and finished moves cancelled or done makes the production done', () => {
    expect(
      computeProductionState(
        input({
          rawMoves: [{ state: 'done' }, { state: 'cancel' }],
          finishedMoves: [{ state: 'done' }],
        }),
      ),
    ).toBe('done');
  });

  test('a done production stays done even with pending moves', () => {
    expect(
      computeProductionState(
        input({
          state: 'done',
          rawMoves: [{ state: 'assigned' }],
          finishedMoves: [{ state: 'assigned' }],
        }),
      ),
    ).toBe('done');
  });

  test('without raw moves the done branch does not apply', () => {
    // Python's "production.move_raw_ids and all(...)" is an empty recordset,
    // which is falsy: an MO with only finished moves is not done.
    expect(computeProductionState(input({ finishedMoves: [{ state: 'done' }] }))).toBe('confirmed');
  });

  test('all workorders finished makes the production to_close', () => {
    expect(computeProductionState(input({ workorderStates: ['done', 'cancel'] }))).toBe('to_close');
  });

  test('a started workorder makes the production progress', () => {
    expect(computeProductionState(input({ workorderStates: ['progress', 'pending'] }))).toBe(
      'progress',
    );
    expect(computeProductionState(input({ workorderStates: ['done', 'pending'] }))).toBe(
      'progress',
    );
  });

  test('a picked component makes the production progress', () => {
    expect(computeProductionState(input({ rawMoves: [{ state: 'assigned', picked: true }] }))).toBe(
      'progress',
    );
    expect(computeProductionState(input({ rawMoves: [{ state: 'assigned' }] }))).toBe('confirmed');
  });

  test('to_close wins over progress when every workorder is finished', () => {
    expect(
      computeProductionState(
        input({ rawMoves: [{ state: 'assigned', picked: true }], workorderStates: ['done'] }),
      ),
    ).toBe('to_close');
  });

  test('no matching branch leaves the state unchanged', () => {
    expect(
      computeProductionState(
        input({
          state: 'progress',
          rawMoves: [{ state: 'assigned' }],
          finishedMoves: [{ state: 'assigned' }],
        }),
      ),
    ).toBe('progress');
  });
});
