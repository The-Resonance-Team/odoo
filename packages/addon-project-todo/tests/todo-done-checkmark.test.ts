import { describe, expect, test } from 'bun:test';

import {
  computeTodoIsDone,
  computeTodoNotDoneState,
  computeTodoToggledValue,
  shouldReloadTodoDoneState,
  shouldUseStateSelectionUpdate,
  TODO_DONE_CHECKMARK_EXTRA_PROPS,
} from '../index';

// Odoo 20 source: odoo-old/addons/project_todo/static/src/components/
// todo_done_checkmark/todo_done_checkmark.js and static tests
// todo_done_checkmark.test.js.

describe('computeTodoNotDoneState (onMounted, :22-25)', () => {
  test('a done to-do remembers in progress', () => {
    expect(computeTodoNotDoneState('1_done')).toBe('01_in_progress');
  });

  test('any other value is remembered as is', () => {
    expect(computeTodoNotDoneState('01_in_progress')).toBe('01_in_progress');
    expect(computeTodoNotDoneState('1_canceled')).toBe('1_canceled');
    expect(computeTodoNotDoneState(false)).toBe(false);
  });
});

describe('computeTodoIsDone (useEffect, :26-30)', () => {
  test('done exactly for 1_done', () => {
    expect(computeTodoIsDone('1_done')).toBe(true);
    expect(computeTodoIsDone('01_in_progress')).toBe(false);
    expect(computeTodoIsDone(false)).toBe(false);
  });

  test('a frozen state skips the reload', () => {
    // :27 if not this.stateDone.notReloadState.
    expect(shouldReloadTodoDoneState(false)).toBe(true);
    expect(shouldReloadTodoDoneState(true)).toBe(false);
  });
});

describe('computeTodoToggledValue (onDoneToggled, :54)', () => {
  test('an undone to-do becomes done', () => {
    expect(computeTodoToggledValue('01_in_progress', '01_in_progress')).toBe('1_done');
    expect(computeTodoToggledValue(false, false)).toBe('1_done');
    expect(computeTodoToggledValue('1_canceled', '1_canceled')).toBe('1_done');
  });

  test('a done to-do returns to the state remembered on mount', () => {
    expect(computeTodoToggledValue('1_done', '01_in_progress')).toBe('01_in_progress');
    expect(computeTodoToggledValue('1_done', '1_canceled')).toBe('1_canceled');
  });
});

describe('shouldUseStateSelectionUpdate (onDoneToggled, :55-62)', () => {
  test('card and list views update through the state selection field', () => {
    expect(shouldUseStateSelectionUpdate('card')).toBe(true);
    expect(shouldUseStateSelectionUpdate('list')).toBe(true);
  });

  test('other views update the record directly', () => {
    expect(shouldUseStateSelectionUpdate('form')).toBe(false);
    expect(shouldUseStateSelectionUpdate('kanban')).toBe(false);
    expect(shouldUseStateSelectionUpdate(undefined)).toBe(false);
  });
});

describe('field props (:9-14)', () => {
  test('declares the three extra props beyond the standard ones', () => {
    expect(TODO_DONE_CHECKMARK_EXTRA_PROPS).toEqual(['showLabel', 'withCommand', 'viewType']);
  });
});
