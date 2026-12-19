// Public entry point: pure ports of Odoo 20 point_of_sale behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: order-line amounts, discounts, margins and onchange values; order
// tax totals, prices, paid checks, margins and invoicing flags; order naming;
// refund values and plans; payment checks and aggregation; session, config
// and payment-method decisions; receipt/ticket values; POS category, preset
// and product master data. The ORM writes, the OWL frontend, hardware/IoT,
// printers and mail wiring are out of scope; docs/diff/point-of-sale.md maps
// every method.

export type { CheckResult, OpaqueId } from './lib/common';

export type {
  TaxableLine,
  OrderLineAmountInput,
  OrderLineAmounts,
  OnchangeAmountsInput,
  TipLineInput,
  LineMarginInput,
  LineMargin,
  DiscountAmountInput,
  PriceNoDiscountInput,
  RefundQuantityInput,
  RefundQuantityCheck,
} from './lib/order-line';
export {
  computeAmountLineAll,
  computeOnchangeAmounts,
  isTipLine,
  computeLineMargin,
  getDiscountAmount,
  hasDiscount,
  getPriceNoDiscount,
  checkRefundQuantity,
  isRefundableLine,
  computeRefundedQty,
  computeHasRefundableLines,
} from './lib/order-line';

export type {
  RefundSignInput,
  OrderLineBaseLineInput,
  CashRoundingMethod,
  CashRoundingSelectionInput,
  OrderTaxTotalsInput,
  OrderTaxTotals,
  OrderPricesInput,
  OrderPrices,
} from './lib/order-totals';

export type {
  PaymentLine,
  OrderRoundingInput,
  PosOrderPaidInput,
  OrderPaidInput,
  OrderPaidCheck,
  OrderMarginInput,
  OrderMargin,
  RefundRelatedLine,
  RefundRelatedFields,
  InvoicedInput,
  InvoicedFields,
} from './lib/order-checks';
export {
  isRefundOrNegative,
  prepareOrderLineBaseLine,
  selectCashRounding,
  computeOrderTaxTotals,
  computeOrderPrices,
} from './lib/order-totals';
export {
  getRoundedAmount,
  isPosOrderPaid,
  checkOrderPaid,
  computeOrderMargin,
  computeRefundRelatedFields,
  computeIsInvoiced,
} from './lib/order-checks';

export type {
  SequenceReference,
  NextOrderRefInput,
  OrderNameFromReferenceInput,
  OrderNameInput,
} from './lib/order-naming';
export {
  updateSequenceNumber,
  getNextOrderRef,
  getReferenceLastPart,
  getOrderNameFromPosReference,
  computeOrderName,
} from './lib/order-naming';

export type {
  RefundDataInput,
  RefundData,
  RefundOrderValuesInput,
  RefundOrderValues,
  RefundLineCommand,
  RefundableLine,
  RefundLineLink,
  RefundLinePlan,
} from './lib/refunds';
export {
  prepareRefundData,
  prepareRefundValues,
  getRefundedOrderIds,
  planRefundLines,
} from './lib/refunds';

export type {
  PaymentAmount,
  PaymentDisplayNameInput,
  PaymentEditableInput,
  PaymentMethodAllowedInput,
  ForeignCurrency,
  ChangePaymentInput,
  ChangePaymentValues,
  ChangePaymentPlan,
  MoveLinePayment,
  AggregatedMoveLinePayment,
} from './lib/payments';
export {
  computeAmountPaid,
  computePaymentDisplayName,
  isPaymentEditable,
  checkPaymentMethodAllowed,
  planChangePayment,
  aggregateMoveLinePayments,
} from './lib/payments';

export type {
  ClosingDifferenceInput,
  DeleteSessionInput,
  OrderStateRef,
  DraftOrderCheck,
  InvoicedOrderRef,
  InvoicedSplit,
  MoveStateRef,
  PostedOrdersCheck,
  CompanyCurrencyInput,
  CapturedPayment,
  CashMove,
  CashInOutEntry,
  PresetOrder,
  PresetCount,
  CashStatementDifferenceInput,
} from './lib/session';
export {
  computeClosingDifference,
  checkDeleteSession,
  getClosedOrders,
  checkNoDraftOrders,
  splitInvoicedOrders,
  checkInvoicedOrdersPosted,
  computeIsInCompanyCurrency,
  sumCapturedPayments,
  getCashInOutList,
  getOrderCountByPreset,
  computeCashStatementDifference,
} from './lib/session';

export type {
  DomainNode,
  DomainCondition,
  DomainGroup,
  DomainOperator,
  OrderStateFilter,
} from './lib/domains';
export {
  getPaidOrdersConfigDomain,
  getCapturedPaymentsDomain,
  getSearchOrderStateDomain,
  getClosingHourWindowDomain,
} from './lib/domains';

export type {
  CurrencyComputeInput,
  FastPaymentMethods,
  SessionRef,
  CurrentSession,
  SessionUserRef,
  CurrentSessionUser,
  RoundingStrategyInput,
  ConfigCurrencyCheckInput,
  AvailablePricelistsInput,
  RoundingForInvoiceInput,
} from './lib/config';
export {
  computeCurrencyId,
  computeCashControl,
  computeFastPaymentMethodIds,
  computeCurrentSession,
  computeCurrentSessionUser,
  checkSingleCashPaymentMethod,
  checkRoundingMethodStrategy,
  checkConfigCurrencies,
  getAvailablePricelistIds,
  isQuantitiesSet,
  computeRoundingMethodForInvoice,
} from './lib/config';

export type {
  PaymentMethodType,
  ProviderSelections,
  ForcePaymentTypeValuesInput,
  WriteForbiddenInput,
  CashMethodSingleShopInput,
} from './lib/payment-method';
export {
  computeType,
  computeAvailablePaymentMethodTypes,
  computeAvailablePaymentProviders,
  computeHideQrCodeMethod,
  forcePaymentMethodTypeValues,
  isWriteForbidden,
  checkPaymentMethodCurrencyIds,
  checkJournalPaymentMethodType,
  checkCashMethodSingleShop,
} from './lib/payment-method';

export type {
  NoteValue,
  PresetDateTimeKind,
  PresetDateTimeInput,
  ReceiptTaxValuesInput,
  ReceiptTaxLineValue,
  ReceiptTaxValues,
  ItemCountLine,
  ReceiptConditionsInput,
  ReceiptConditions,
  TipsConfigurationInput,
  TipsConfiguration,
  PresetCustomerInput,
  PresetCustomerInfo,
} from './lib/receipt';

export type {
  PreparationChangeLine,
  PreparationChange,
  GroupedPreparationChange,
  SplitReceiptLine,
  SplitReceipt,
  ServiceFeeDisplayInput,
  ServiceFeeDisplayInfo,
  ReceiptLineDisplayPriceInput,
} from './lib/receipt-preparation';
export {
  getStrNotes,
  presetDateTimeKind,
  computeReceiptTaxValues,
  getTotalItemCount,
  getCashierName,
  computeReceiptConditions,
  computeTipsConfiguration,
  getPresetCustomerInfo,
} from './lib/receipt';

export {
  preparePreparationGroupedData,
  splitReceiptsPerProduct,
  getServiceFeeDisplayInfo,
  computeReceiptLineDisplayPrice,
} from './lib/receipt-preparation';

export type { CompleteNameInput, HourCheckInput, HourCheckReason } from './lib/category';
export {
  computeCompleteName,
  getDescendantIds,
  getParentIds,
  checkCategoryHour,
} from './lib/category';

export type { ServiceFeeCheckInput, AttendanceSlot } from './lib/preset';
export { checkServiceFee, checkAttendanceSlots } from './lib/preset';

export type { TaxFilterInput } from './lib/product';
export {
  computeColorFromCategories,
  computeAvailableInPosOnSaleOk,
  computeSaleOkOnAvailableInPos,
  checkComboInclusions,
  filterTaxesOnCompany,
  isPosSpecialProduct,
} from './lib/product';
