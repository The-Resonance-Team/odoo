// Public entry point: pure ports of Odoo 20 l10n_in_ewaybill_stock (the stock
// branches of the e-waybill document, tax details, item payload, checks and
// picking actions). Implementation lives in lib/ and is private
// (packages/README.md). docs/diff/l10n-in-ewaybill-stock.md maps every method
// to ported, gap or out of scope.

export type {
  EwaybillAccountMoveRef,
  EwaybillDocumentDetails,
  EwaybillStockPickingRef,
  FiscalPositionDecision,
  FiscalPositionInput,
  SellerBuyerDetails,
  SellerBuyerInput,
} from './lib/document';
export {
  EWAYBILL_DEPENDENCIES,
  computeEwaybillFiscalPosition,
  ewaybillCompany,
  ewaybillDisplayName,
  ewaybillDocumentDetails,
  isIncomingEwaybill,
  sellerBuyerDetails,
} from './lib/document';

export type {
  PrintDecision,
  ResetToPendingDecision,
  ResetToPendingValues,
  SetToChallanDecision,
  StockEwaybillLine,
  StockEwaybillStateInput,
} from './lib/checks';
export {
  STOCK_PICKING_STATE_LABELS,
  checkEwaybillState,
  checkStockEwaybillLines,
  printDecision,
  resetToPendingDecision,
  setToChallanDecision,
} from './lib/checks';

export { extractDigits, l10nInRoundValue, truncateCodePoints } from './lib/values';

export type {
  ClassifiedTax,
  EwaybillLineDetails,
  EwaybillStockMove,
  GstTagIds,
  GstTaxName,
  MoveTaxDetails,
  StockMoveTaxInput,
  StockMoveWithTaxDetails,
  StockTaxPayload,
  StockTaxTotals,
} from './lib/tax-details';
export {
  ewaybillLineDetails,
  prepareStockTaxDetailsJsonPayload,
  taxDetailsByStockMove,
  taxDetailsForStock,
} from './lib/tax-details';

export type { StockBasePayloadInput } from './lib/payload';
export { prepareBaseJsonPayloadForStock } from './lib/payload';

export type {
  CreateEwaybillPlan,
  CreateEwaybillPlanInput,
  EwaybillStockProduct,
  PickingWithEwaybills,
} from './lib/picking';
export {
  createEwaybillPlan,
  missingHsnProductNames,
  pickingEwaybillName,
  pickingUnlinkError,
} from './lib/picking';

export type { EwaybillComputeContext, EwaybillTaxIdsInput, EwaybillTaxRef } from './lib/stock-move';
export {
  computeEwaybillPriceUnit,
  computeEwaybillTaxIds,
  shouldComputeEwaybillValues,
} from './lib/stock-move';
