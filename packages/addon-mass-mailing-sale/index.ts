// Public entry point: pure ports of Odoo 20 mass_mailing_sale.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, SQL execution, views, assets, controllers and translations are not
// ported; docs/diff/mass_mailing_sale.md maps every method to ported, gap
// or out of scope.

export {
  AB_TESTING_WINNER_SELECTION,
  AB_TESTING_WINNER_SELECTION_ADD,
  MASS_MAILING_SALE_AB_TESTING_WINNER_SELECTION,
  MASS_MAILING_SALE_AB_TESTING_WINNER_SELECTION_ADD,
  PRODUCT_SNAPSHOT_FIELDS,
  SALE_AB_TESTING_WINNER_SELECTION,
  SALE_ORDER_MAILING_DEFAULT_DOMAIN,
  SALE_ORDER_MAILING_ENABLED,
  getSnippetName,
  productSnapshotModelDisplayName,
  selectionLabel,
} from './lib/fields';

export {
  isSaleOrderMailingEnabled,
  getSaleOrderMailingDefaultDomain,
  mailingGetDefaultDomain,
} from './lib/sale-order';

export type {
  InvoicedMove,
  RateRowLike,
  SaleInvoicedAmountInput,
  SaleOrderForMailingCount,
  SaleQuotationCountInput,
} from './lib/mailing-mailing';
export {
  INVOICED_MOVE_TYPES,
  buildUtmReference,
  computeCurrencyId,
  computeSaleInvoicedAmount,
  computeSaleInvoicedAmountForMailing,
  computeSaleInvoicedAmountForMailingInput,
  computeSaleInvoicedAmounts,
  computeSaleQuotationCount,
  computeSaleQuotationCountForMailing,
  computeSaleQuotationCounts,
  countSaleQuotations,
  effectiveRateForMove,
  formatUtmReference,
  invoicedMoveDomain,
  invoicedMoveSearchDomain,
  isInvoicedMove,
  isInvoicedMoveState,
  isInvoicedMoveType,
  isCountedQuotationState,
  mailingUtmReference,
  mapSaleQuotationCount,
  readSaleQuotationCount,
  selectRateBefore,
  utmReference,
} from './lib/mailing-mailing';

export type {
  CurrencyLike,
  PrepareStatisticsEmailValuesInput,
  StatisticsEmailValues,
} from './lib/statistics-email';
export {
  computeStatisticsEmailValues,
  formatDecimalizedAmount,
  formatDecimalizedNumber,
  prepareStatisticsEmail,
  prepareStatisticsEmailValues,
} from './lib/statistics-email';

export type {
  ProductSnapshotRecord,
  ProductSnapshotRenderingContext,
} from './lib/product-snapshot';
export { PRODUCT_SNAPSHOT_SNIPPET_INFO, productSnapshotSnippetInfo } from './lib/product-snapshot';

// Convenience re-exports under Odoo method names.
export { computeCurrencyId as _computeCurrencyId } from './lib/mailing-mailing';

export {
  actionRedirectToInvoiced,
  actionRedirectToQuotations,
  buildInvoicedAction,
  buildQuotationsAction,
  mailingKeys,
  planInvoicedAction,
  planQuotationsAction,
  redirectToInvoiced,
  redirectToQuotations,
} from './lib/mailing-actions';

export type { MailingActionPlan } from './lib/mailing-actions';
