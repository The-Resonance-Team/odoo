// Public entry point: pure ports of Odoo 20 sale_project_margin behavior (the
// project.project estimated-cost compute and the forecast-margin action shape).
// Implementation lives in lib/ and is private (packages/README.md). The ORM
// fetch (_fetch_sale_order_items), the views, report, menu and embedded action
// wiring are not ported; docs/diff/sale_project_margin.md maps every method to
// ported, gap or out of scope.

export type {
  EstimatedMarginActionInput,
  EstimatedMarginActionPatch,
  ProjectEstimatedCostValues,
  SaleOrderLineMarginInput,
} from './lib/estimated-cost';
export {
  computeEstimatedCost,
  computeEstimatedMarginAction,
  FORECAST_MARGIN_ACTION_XMLID,
  OPEN_TASK_SALE_ORDER_ITEMS_DOMAIN,
} from './lib/estimated-cost';
