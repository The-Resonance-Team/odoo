// Port of the dashboard editing operations.
// Source: odoo-old/addons/board/static/src/board_controller.js:55-119
// (moveAction, selectLayout, closeAction, toggleAction), pinned Odoo 20
// commit 67611077d3ee.
//
// Odoo mutates the reactive board in place. These functions return a new
// BoardArch and never mutate their input; the resulting board state is the
// same (see docs/diff/board.md, intentional differences).

import type { BoardAction, BoardArch } from './board-arch';
import { BoardError } from './errors';

interface MutableColumn {
  actions: BoardAction[];
}

function cloneColumns(board: BoardArch): MutableColumn[] {
  return board.columns.map((column) => ({ actions: [...column.actions] }));
}

/**
 * `moveAction` (board_controller.js:55-76): move an action between columns or
 * inside one column. Odoo's in-column branch inserts at `to + 1` before
 * removing the source, which lands the action at `to`.
 */
export function moveBoardAction(
  board: BoardArch,
  fromColumn: number,
  fromAction: number,
  toColumn: number,
  toAction: number,
): BoardArch {
  const columns = cloneColumns(board);
  const source = columns[fromColumn];
  const target = columns[toColumn];
  if (!source || !target) {
    throw new BoardError('invalid-arch', 'cannot move an action from or to a missing column');
  }
  const action = source.actions[fromAction];
  if (!action) {
    throw new BoardError('invalid-arch', 'cannot move a missing action');
  }
  if (fromColumn !== toColumn) {
    source.actions.splice(fromAction, 1);
    target.actions.splice(toAction, 0, action);
  } else {
    if (fromAction === toAction) {
      return board;
    }
    const actions = source.actions;
    if (fromAction < toAction) {
      actions.splice(toAction + 1, 0, action);
      actions.splice(fromAction, 1);
    } else {
      actions.splice(fromAction, 1);
      actions.splice(toAction, 0, action);
    }
  }
  return { ...board, columns };
}

/**
 * `selectLayout` (board_controller.js:78-100): change the layout. When the
 * new layout has fewer columns, every action of the hidden trailing columns
 * is appended to the last visible column, in column order.
 */
export function selectBoardLayout(board: BoardArch, layout: string): BoardArch {
  const nextColumnCount = layout.split('-').length;
  const columns = cloneColumns(board);
  if (nextColumnCount < board.colNumber) {
    const lastVisible = columns[nextColumnCount - 1];
    if (!lastVisible) {
      throw new BoardError('invalid-arch', `layout '${layout}' has no visible column`);
    }
    for (let index = nextColumnCount; index < board.colNumber; index += 1) {
      const column = columns[index];
      if (!column) {
        throw new BoardError('invalid-arch', `column ${index} does not exist`);
      }
      lastVisible.actions.push(...column.actions);
      column.actions.length = 0;
    }
  }
  return { ...board, layout, colNumber: nextColumnCount, columns };
}

/**
 * `closeAction` confirm branch (board_controller.js:102-112): remove the
 * action at the given index. Array.splice keeps Odoo's behavior for a
 * negative index (the action was not found by indexOf).
 */
export function removeBoardAction(
  board: BoardArch,
  columnIndex: number,
  actionIndex: number,
): BoardArch {
  const columns = cloneColumns(board);
  const column = columns[columnIndex];
  if (!column) {
    throw new BoardError('invalid-arch', `column ${columnIndex} does not exist`);
  }
  column.actions.splice(actionIndex, 1);
  return { ...board, columns };
}

/** `toggleAction` (board_controller.js:114-119): flip the folded flag. */
export function toggleBoardAction(
  board: BoardArch,
  columnIndex: number,
  actionIndex: number,
): BoardArch {
  const columns = cloneColumns(board);
  const column = columns[columnIndex];
  const action = column?.actions[actionIndex];
  if (!column || !action) {
    throw new BoardError('invalid-arch', 'cannot toggle a missing action');
  }
  column.actions[actionIndex] = { ...action, isFolded: !action.isFolded };
  return { ...board, columns };
}
