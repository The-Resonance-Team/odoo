// Public entry point: pure ports of Odoo 20 project_stock
// (project.project picking actions and the stock.picking project link).
// Implementation lives in lib/ and is private (packages/README.md).
// Opening the actions, rendering the help template and ORM/DML are not
// ported; docs/diff/project-stock.md maps every method to ported, out of scope
// or unknown.

export type {
  PickingActionInput,
  PickingActionValues,
  PickingTypeCode,
} from './lib/picking-action';
export {
  buildPickingAction,
  computePickingContext,
  computePickingDomain,
  computePickingViewMode,
} from './lib/picking-action';

export { getProjectPickingDomain } from './lib/stock-picking';
