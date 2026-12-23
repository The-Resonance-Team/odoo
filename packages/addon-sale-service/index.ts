// Public entry point: pure ports of Odoo 20 sale_service behavior.
// Implementation lives in lib/ and is private (packages/README.md). The
// sale.order.line ORM field, its SQL column init and partial index, the name
// search itself, the OWL component and the dialog/RPC stay with the caller;
// docs/diff/sale_service.md maps every method to ported, gap or out of scope.

export type { DomainLeaf, RecordId, ServiceLineDomainOptions } from './lib/service-line';
export {
  computeIsService,
  SALE_LINE_SERVICE_STATES,
  saleLineServiceDomain,
} from './lib/service-line';

export type {
  AdditionalNameLine,
  AdditionalNameOptions,
  ServiceLineDisplayLine,
  ServiceLineDisplayOptions,
  ServiceLineDisplayPlan,
} from './lib/display-name';
export { computeAdditionalNamePerId, planServiceLineDisplayNames } from './lib/display-name';

export type { ServiceNameSearchInput, ServiceNameSearchPlan } from './lib/name-search';
export {
  planServiceLineNameSearch,
  SERVICE_NAME_SEARCH_FIELDS,
  SERVICE_NAME_SEARCH_ORDER,
} from './lib/name-search';

export type {
  SalesOrderDialogInput,
  SalesOrderDialogPlan,
  ServiceLineLink,
} from './lib/create-button';
export {
  planSalesOrderDialog,
  planServiceLineLink,
  SALES_ORDER_DIALOG_MODEL,
  SALES_ORDER_DIALOG_TITLE,
} from './lib/create-button';
