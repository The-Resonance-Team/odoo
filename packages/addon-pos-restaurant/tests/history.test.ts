import { describe, expect, test } from 'bun:test';

import { History } from '../index';

// Odoo source: floor_plan/utils/history.js of pos_restaurant.

describe('History', () => {
  test('undo and redo walk the stack', () => {
    const history = new History<string>();
    history.add('a');
    history.add('b');
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);
    expect(history.undo()).toBe('b');
    expect(history.undo()).toBe('a');
    expect(history.undo()).toBeNull();
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(true);
    expect(history.redo()).toBe('a');
    expect(history.redo()).toBe('b');
    expect(history.redo()).toBeNull();
  });

  test('a new item drops the forward branch', () => {
    const history = new History<number>();
    history.add(1);
    history.add(2);
    history.undo();
    history.add(3);
    expect(history.canRedo()).toBe(false);
    expect(history.undo()).toBe(3);
    expect(history.undo()).toBe(1);
  });

  test('keeps at most 50 items, dropping the oldest', () => {
    const history = new History<number>();
    for (let i = 0; i < 51; i++) {
      history.add(i);
    }
    expect(history.items).toHaveLength(50);
    expect(history.items[0]).toBe(1);
    expect(history.undo()).toBe(50);
  });

  test('reset empties the stack', () => {
    const history = new History<string>();
    history.add('a');
    history.reset();
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(false);
    expect(history.undo()).toBeNull();
  });
});
