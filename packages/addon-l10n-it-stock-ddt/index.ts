// Public entry point: pure ports of Odoo 20 l10n_it_stock_ddt, the Italian
// Transport Document (DDT) bridge between stock deliveries and invoices.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/l10n-it-stock-ddt.md maps every method to ported, gap or out of
// scope.

export {
  documentTypeMapping,
  featuresForDocumentTypeSelection,
  invoiceIsDirect,
} from './lib/ddt-document';
export type {
  InvoiceFeatures,
  ItDocumentTypeInfo,
  ItDocumentTypeMapping,
} from './lib/ddt-document';

export { getDdtValues } from './lib/ddt-links';
export type {
  DdtInvoiceLineRef,
  DdtMoveRef,
  DdtRelatedInvoiceLineRef,
  DdtSaleLineRef,
  DdtValues,
  DdtValuesInput,
} from './lib/ddt-links';

export { computeDdtIds, ediTemplateValues, linkedDdtsAction } from './lib/ddt-invoice';
export type {
  DdtActionDomain,
  DdtIdsInput,
  DdtIdsResult,
  DdtWindowAction,
} from './lib/ddt-invoice';

export {
  DDT_DEFAULTS,
  DDT_TRANSPORT_METHODS,
  DDT_TRANSPORT_REASONS,
  ddtSequenceCreateValues,
  getDdtSequenceVals,
  postInitDdtSequenceValues,
  selectDdtNumberPickings,
  showPrintDdtButton,
} from './lib/ddt-sequence';
export type {
  DdtNumberPickingRef,
  DdtPostInitPickingTypeRef,
  DdtPostInitSequenceValues,
  DdtPrintPickingInput,
  DdtSequenceCreateInput,
  DdtSequenceCreateValues,
  DdtSequenceVals,
} from './lib/ddt-sequence';
