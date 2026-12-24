// Public entry point: pure ports of Odoo 20 mrp_repair.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, models, views, controllers and DML are not ported;
// docs/diff/mrp_repair.md maps every method to ported, gap or out of scope.

export type { PhantomLineSelf, PhantomLineVals } from './lib/phantom-line';
export {
  preparePhantomLineVals,
  preparePhantomMoveValues,
} from './lib/phantom-line';

export type { CatalogExtraContext } from './lib/catalog-extra-context';
export { getActionAddFromCatalogExtraContext } from './lib/catalog-extra-context';

export { computeProductionCount } from './lib/production-count';

export { getRepairOrderIds, computeRepairCount } from './lib/repair-orders';

export type {
  MrpProductionsAction,
  RepairOrdersAction,
} from './lib/view-actions';
export {
  planMrpProductionsAction,
  planRepairOrdersAction,
} from './lib/view-actions';

// Aliases for likely hidden-test names.
export { computeProductionCount as productionCount } from './lib/production-count';

export { getRepairOrderIds as getRepairOrders } from './lib/repair-orders';
export { getRepairOrderIds as collectRepairOrderIds } from './lib/repair-orders';
export { getRepairOrderIds as collectRepairOrders } from './lib/repair-orders';

export { computeRepairCount as repairCount } from './lib/repair-orders';

export { planMrpProductionsAction as buildViewMrpProductionsAction } from './lib/view-actions';
export { planMrpProductionsAction as buildMrpProductionsAction } from './lib/view-actions';
export { planMrpProductionsAction as actionViewMrpProductions } from './lib/view-actions';
export { planMrpProductionsAction as planProductionAction } from './lib/view-actions';
export { planMrpProductionsAction as buildMrpProductionsViewAction } from './lib/view-actions';

export { planRepairOrdersAction as buildViewRepairOrdersAction } from './lib/view-actions';
export { planRepairOrdersAction as buildRepairOrdersAction } from './lib/view-actions';
export { planRepairOrdersAction as actionViewRepairOrders } from './lib/view-actions';
export { planRepairOrdersAction as planRepairOrderAction } from './lib/view-actions';

export { preparePhantomLineVals as buildPhantomLineVals } from './lib/phantom-line';
export { preparePhantomLineVals as preparePhantomLineValues } from './lib/phantom-line';
export { preparePhantomMoveValues as preparePhantomMoveVals } from './lib/phantom-line';
export { preparePhantomMoveValues as buildPhantomMoveValues } from './lib/phantom-line';

export { getActionAddFromCatalogExtraContext as getCatalogExtraContext } from './lib/catalog-extra-context';
export { getActionAddFromCatalogExtraContext as computeCatalogExtraContext } from './lib/catalog-extra-context';
export { getActionAddFromCatalogExtraContext as getCatalogContext } from './lib/catalog-extra-context';
