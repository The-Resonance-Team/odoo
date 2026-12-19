// Public entry point: pure ports of Odoo 20 board behavior.
// Implementation lives in lib/ and is private (packages/README.md). The ORM
// writes, RPC calls, components, views, assets and the py_js expression
// boundary are not ported; docs/diff/board.md maps every method to ported,
// gap or out of scope.

export type { BoardErrorCode } from './lib/errors';
export { BoardError } from './lib/errors';

export type { BoardDomain, BoardDomainValue } from './lib/board-domain';
export { parseBoardDomain } from './lib/board-domain';

export type { BoardAction, BoardArch, BoardColumn } from './lib/board-arch';
export {
  BOARD_COLUMN_COUNT,
  BOARD_LAYOUTS,
  DEFAULT_BOARD_LAYOUT,
  parseBoardArch,
} from './lib/board-arch';

export {
  moveBoardAction,
  removeBoardAction,
  selectBoardLayout,
  toggleBoardAction,
} from './lib/board-mutations';

export type { AddToBoardConfig, BoardContextSources } from './lib/board-context';
export {
  ADD_TO_BOARD_MENU,
  buildBoardContextToSave,
  isAddToBoardDisplayed,
} from './lib/board-context';

export type {
  BoardActionView,
  BoardActionViewDescriptor,
  BoardActionViewProps,
  BoardRecordAction,
  LoadedBoardAction,
} from './lib/board-action-props';
export { buildBoardActionView, buildBoardRecordAction } from './lib/board-action-props';

export { serializeBoardArch } from './lib/board-serialize';
export { preprocessBoardArch } from './lib/board-preprocess';
export type { BoardActionToAdd, DashboardAction } from './lib/board-add-action';
export { addActionToBoardArch, canAddActionToDashboard } from './lib/board-add-action';
