// Public entry point: pure ports of Odoo 20 project_account
// (the project.project analytic items action). Implementation lives in lib/
// and is private (packages/README.md). The action lookup, the stored context
// parse and opening the action are not ported; docs/diff/project-account.md
// maps every method to ported, out of scope or unknown.

export type {
  AnalyticItemsActionInput,
  AnalyticItemsActionValues,
} from './lib/analytic-items-action';
export { buildAnalyticItemsAction } from './lib/analytic-items-action';
