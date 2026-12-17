// Public entry point: pure ports of Odoo 20 product_expiry
// (stock.lot dates and alerts, product.template tracking write,
// stock.move.line and stock.move expiration values and date-format guessing,
// stock.picking expiry confirmation, stock.quant fresh-quantity rules,
// stock.rule scheduler decisions and the settings onchanges). Implementation
// lives in lib/ and is private (packages/README.md). Views, data, report SQL,
// controllers, wizards and ORM/DML are not ported; docs/diff/product-expiry.md
// maps every method to ported, unknown or out of scope.

export type { OdooDateTime } from './lib/dates';

export type {
  AlertActivity,
  AlertDateExceededPlan,
  AlertLot,
  AlertQuant,
  ExpirationDateInput,
  LotDates,
  LotDatesInput,
  LotDisplayNameInput,
} from './lib/lot';
export {
  ALERT_ACTIVITY_NOTE,
  ALERT_ACTIVITY_SUMMARY,
  computeExpirationDate,
  computeLotDates,
  computeLotDisplayName,
  computeProductExpiryAlert,
  planAlertDateExceeded,
} from './lib/lot';

export { computeWithExpirationContext, planTemplateWrite } from './lib/product-template';

export {
  EXPIRY_DATE_ON_DELIVERY_SLIP_GROUP,
  computeGroupLotOnDeliverySlipOnchange,
  computeGroupStockProductionLotOnchange,
  computeLightGroupXmlids,
  computeModuleProductExpiryOnchange,
} from './lib/res-config-settings';

export type { MoveLineExpirationInput, MoveLineRemovalInput } from './lib/stock-move-line';
export {
  computeMoveLineExpirationDate,
  computeMoveLineRemovalDate,
  computeNewLotVals,
} from './lib/stock-move-line';

export type {
  FormattingOptionsInput,
  GeneratedLotLineValsInput,
  LotLineVals,
  MoveLineCommand,
  SerialMoveLineCommandsInput,
  StringFieldData,
  StringIntoFieldDataInput,
} from './lib/stock-move';
export {
  computeExpirationContextDate,
  computeFormattingOptions,
  computeGeneratedLotLineVals,
  computeSerialMoveLineCommands,
  computeStringIntoFieldData,
} from './lib/stock-move';

export type {
  ExpiredWizardActionInput,
  MoveLineExpiryFacts,
  PreActionDoneHookDecision,
  PreActionDoneHookInput,
} from './lib/stock-picking';
export {
  buildExpiredWizardAction,
  computeExpiredPickingIds,
  computePreActionDoneHook,
  selectExpiredMoveLines,
} from './lib/stock-picking';

export type { Gs1BarcodeInput, QuantAvailableQuantityInput } from './lib/stock-quant';
export {
  computeAvailableQuantityWithExpiry,
  computeGs1Barcode,
  computeQuantViewContext,
  computeRemovalStrategyOrder,
} from './lib/stock-quant';

export type { SchedulerRunPlan } from './lib/stock-rule';
export { computeSchedulerTasksToDo, planSchedulerRun } from './lib/stock-rule';
