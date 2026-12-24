// Public entry point: pure ports of Odoo 20 pos_discount configuration,
// order-line predicates, control/decision helpers and the global-discount
// line plan. Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, persistence, receipts, views, translations and tax computation
// are not ported; docs/diff/pos_discount.md maps every method to ported, gap
// or out of scope.

export type { DiscountType, GlobalDiscountSelection } from './lib/types';

export type {
  ConfigDiscountRef,
  DiscountMoveLine,
  DiscountProductRef,
  GlobalDiscountOrderLine,
  GlobalDiscountSummary,
  InstallDiscountDecision,
  OpenUiDiscountInput,
  PosMetadataDiscountInput,
  ResConfigDiscountSettingsInput,
} from './lib/config';
export {
  checkOpenUiDiscountProduct,
  collectDiscountLines,
  collectSpecialProductTemplatesToArchive,
  collectSpecialProducts,
  computeGlobalDiscountSummary,
  computePosDiscountProductId,
  configsToDisableOnUninstall,
  DEFAULT_DISCOUNT_PRODUCT_VALUES,
  DEFAULT_DISCOUNT_PRODUCT_XMLID,
  DISCOUNT_PRODUCT_DOMAIN,
  DISCOUNT_PRODUCT_REQUIRED_MESSAGE,
  DiscountProductRequiredError,
  discountProductAllowedForCompany,
  isGlobalDiscountOrderLine,
  isPosDiscountInvoiceLine,
  planInstallDiscountProduct,
  POS_CONFIG_DISCOUNT_DEFAULTS,
  selectDiscountTemplateToLoad,
} from './lib/config';

export type {
  DiscountLineConfig,
  DiscountOrderLineFacts,
  ServiceFeeApplicabilityInput,
} from './lib/pos-order-line';
export {
  isDiscountLine,
  isGlobalDiscountApplicable,
  isServiceFeeApplicable,
  isValidForRefund,
} from './lib/pos-order-line';

export type {
  DiscountLineKeyAction,
  DiscountTypeOption,
  FinalizedDiscountClickInput,
  TicketOrderLineRef,
} from './lib/discount-controls';
export {
  DISCOUNT_LINE_DISABLED_NUMPAD_VALUES,
  DISCOUNT_LINE_EDIT_ERROR,
  discountStartingValue,
  discountTypeOptions,
  formatDiscountDisplayedValue,
  getNumpadButtonsForDiscount,
  isDiscountLineSelection,
  LAST_DISCOUNT_TYPE_KEY_PREFIX,
  lastDiscountTypeUsed,
  lastDiscountTypeUsedKey,
  normalizeDiscountValue,
  planDiscountLineKeyEdit,
  refundDiscountPlan,
  shouldBlockFinalizedDiscountLineClick,
} from './lib/discount-controls';

export type {
  DiscountExtraTaxData,
  DiscountLineCreation,
  DiscountLineUpdate,
  DiscountLineWithTaxes,
  DraftOrderDiscountState,
  ExistingDiscountLine,
  GlobalDiscountBaseLine,
  GlobalDiscountLinePlan,
  LineUpdateFacts,
  PlanDiscountLinesInput,
  TaxRef,
} from './lib/apply-discount';
export {
  discountAmountForOrder,
  discountProductAlert,
  discountTaxKey,
  globalDiscountApplicableLines,
  groupDiscountLinesByTaxKey,
  isDiscountAccountingFieldUpdate,
  linesToMergeForDestination,
  NO_DISCOUNT_PRODUCT_DIALOG,
  planGlobalDiscountLines,
  shouldReapplyDiscountOnLineUpdate,
  shouldReapplyGlobalDiscount,
} from './lib/apply-discount';
