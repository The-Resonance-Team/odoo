// Public entry point: pure ports of Odoo 20 l10n_es_stock_batch (the DeCA
// attachment compute and country code of stock.picking.batch, and the DeCA
// print action it delegates to stock.picking). Implementation lives in lib/
// and is private (packages/README.md). Views, i18n data, the wizard, the report
// and ORM/DML are not ported; docs/diff/l10n-es-stock-batch.md maps every
// method to ported, gap or out of scope.

export { computeBatchDecaAttachmentIds } from './lib/deca-attachments';

export type { CompanyFiscalCountryRef, FiscalCountryRef } from './lib/company';
export { computeCountryCode } from './lib/company';

export type {
  DecaActionError,
  DecaActionErrorCode,
  DecaActionPlan,
  DecaActionSuccess,
  DecaActionValues,
  DecaPicking,
} from './lib/deca-action';
export {
  planBatchDecaAction,
  planPickingDecaAction,
  selectDecaDeliveries,
} from './lib/deca-action';
