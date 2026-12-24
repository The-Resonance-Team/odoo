// Public entry point: pure ports of the lunch web client helpers.
// Implementation lives in lib/ and is private (packages/README.md).

export type { LunchSearchState, OrderLineActionInput, OrderLineView } from './lib/lunch-web';
export {
  buildLunchSearchDomain,
  buildOrderLineAction,
  computeCurrencyAmount,
  computeDashboardCanOrder,
  computeDashboardHasLines,
  computeDashboardLocationName,
  computeFavoriteFieldReadonly,
  computeLineBadgeClass,
  computeLineCanAdd,
  computeLineCanEdit,
  computeLineHasToppings,
  computeSearchDateFilterKey,
  filterKanbanGroupsOrRecords,
  filterListRecords,
  mergeLunchSearchState,
  SEARCH_DATE_FILTER_KEYS,
} from './lib/lunch-web';
