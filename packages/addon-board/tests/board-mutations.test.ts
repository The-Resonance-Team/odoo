import { describe, expect, test } from 'bun:test';

import {
  moveBoardAction,
  parseBoardArch,
  removeBoardAction,
  selectBoardLayout,
  toggleBoardAction,
} from '../index';

// Odoo 20 source: odoo-old/addons/board/static/src/board_controller.js
//   moveAction :56-80, selectLayout :82-105, closeAction :107-118,
//   toggleAction :121-126

const threeActions = parseBoardArch(`
  <form string="My Dashboard">
    <board style="2-1">
      <column>
        <action name="1" string="A"></action>
        <action name="2" string="B"></action>
        <action name="3" string="C"></action>
      </column>
      <column></column>
    </board>
  </form>`);

const titles = (board: ReturnType<typeof parseBoardArch>, column: number) =>
  board.columns[column]?.actions.map((action) => action.title);

describe('moveBoardAction', () => {
  test('moves an action down inside a column', () => {
    const moved = moveBoardAction(threeActions, 0, 0, 0, 1);
    expect(titles(moved, 0)).toEqual(['B', 'A', 'C']);
  });

  test('moves an action up inside a column', () => {
    const moved = moveBoardAction(threeActions, 0, 2, 0, 0);
    expect(titles(moved, 0)).toEqual(['C', 'A', 'B']);
  });

  test('moves an action to the same index without changes', () => {
    expect(moveBoardAction(threeActions, 0, 1, 0, 1)).toBe(threeActions);
  });

  test('moves an action to another column', () => {
    const moved = moveBoardAction(threeActions, 0, 1, 1, 0);
    expect(titles(moved, 0)).toEqual(['A', 'C']);
    expect(titles(moved, 1)).toEqual(['B']);
  });

  test('does not mutate the input board', () => {
    moveBoardAction(threeActions, 0, 0, 1, 0);
    expect(titles(threeActions, 0)).toEqual(['A', 'B', 'C']);
    expect(titles(threeActions, 1)).toEqual([]);
  });
});

describe('selectBoardLayout', () => {
  const twoColumns = parseBoardArch(`
    <form>
      <board style="2-1">
        <column><action name="1" string="A"></action></column>
        <column><action name="2" string="B"></action></column>
      </board>
    </form>`);

  test('shrinking merges hidden columns into the last visible one', () => {
    // Mirrors the Odoo test "Correctly soft switch to '1' layout on small
    // screen": both actions end up in the single visible column.
    const selected = selectBoardLayout(twoColumns, '1');
    expect(selected.layout).toBe('1');
    expect(selected.colNumber).toBe(1);
    expect(titles(selected, 0)).toEqual(['A', 'B']);
    expect(titles(selected, 1)).toEqual([]);
    // The input board is untouched.
    expect(titles(twoColumns, 0)).toEqual(['A']);
    expect(titles(twoColumns, 1)).toEqual(['B']);
  });

  test('growing keeps every action in place', () => {
    const selected = selectBoardLayout(twoColumns, '1-1-1');
    expect(selected.colNumber).toBe(3);
    expect(titles(selected, 0)).toEqual(['A']);
    expect(titles(selected, 1)).toEqual(['B']);
  });

  test('the same column count does not merge', () => {
    const selected = selectBoardLayout(twoColumns, '1-1');
    expect(selected.colNumber).toBe(2);
    expect(titles(selected, 0)).toEqual(['A']);
    expect(titles(selected, 1)).toEqual(['B']);
  });
});

describe('removeBoardAction', () => {
  test('removes the action at the index', () => {
    const removed = removeBoardAction(threeActions, 0, 1);
    expect(titles(removed, 0)).toEqual(['A', 'C']);
    expect(titles(threeActions, 0)).toEqual(['A', 'B', 'C']);
  });
});

describe('toggleBoardAction', () => {
  test('flips the folded flag', () => {
    const toggled = toggleBoardAction(threeActions, 0, 0);
    expect(toggled.columns[0]?.actions[0]?.isFolded).toBe(true);
    expect(threeActions.columns[0]?.actions[0]?.isFolded).toBe(false);
    expect(toggleBoardAction(toggled, 0, 0).columns[0]?.actions[0]?.isFolded).toBe(false);
  });
});
