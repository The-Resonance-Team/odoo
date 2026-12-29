// Public entry point: pure Odoo 20 pos_self_order storefront JavaScript
// decisions (attribute selection, variants, order change tracking, categories,
// presets, timing, cart sync and page navigation). Implementation lives in lib/.

export {
  AttributeSelectionHelper,
  formatExtraPrice,
  getAvailableAttributeValues,
  getCustomSelectedValue,
  shouldShowPriceExtra,
} from './lib/attribute-selection';
export type {
  CustomAttributeValue,
  SelectionAttribute,
  SelectionValue,
} from './lib/attribute-selection';

export {
  comboItemHasAttribute,
  formatProductName,
  getAttributeValues,
  getAttributeValuesExtraPrice,
  getBestMatchingVariant,
  getComboBasePriceForItem,
  getComboChoices,
  getComboExtraPriceForItem,
  getComboExtraQtyForItem,
  getProductVariantByAttributes,
  isConfigurableForSelfOrder,
  showComboSelectionPage,
} from './lib/product-selection';
export type {
  AttributeValueWithPrice,
  ComboChoiceFacts,
  ComboChoiceState,
  ComboSelectionCombo,
  ComboSelectionEntry,
  ProductAttributeLine,
  ProductTemplateFacts,
  SelectedComboChoice,
  VariantProduct,
  VariantValueRef,
} from './lib/product-selection';

export {
  applyOrderSerializeOverrides,
  computeLineChanges,
  computeOrderChanges,
  getDisplayPriceWithQty,
  getOrderHistoryRecords,
  getOrderHistoryStateLabel,
  getNameAndDescription,
  getPendingQtyDelta,
  getPendingQtyDeltaForLine,
  getUnsentLines,
  isDeliveryLine,
  isLotTracked,
  isOrderAvailable,
  isTakeawayOrder,
  recomputeLineChanges,
} from './lib/order-state';
export type { LineChangeDiff, LineChangeSnapshot, OrderLineState } from './lib/order-state';

export { buildTimingOptions, formatSortableDateTime } from './lib/storefront-time';
export {
  filterSelfOrderingPaymentMethods,
  getActiveSelfOrderingSnooze,
  getAvailableCategories,
  getSelfService,
  hasMultipleSelfOrderPresets,
  hasSelfOrderingPaymentMethod,
  isCategoryAvailable,
  isCategoryOpenAt,
  isProductAvailableByCategories,
  isSessionOpened,
  isValidSelfOrderSelection,
  resolveFrontendLanguage,
  selectAvailablePresets,
  selectCurrentCategory,
  timeOfDay,
} from './lib/storefront';
export type { CategoryFacts, ProductAvailabilityFacts } from './lib/storefront';

export {
  cancelOrderUsesBackend,
  confirmOrderNavigation,
  getNewOrderDefaults,
  isDynamicQrBlocked,
  isTaxesIncludedInPrice,
  kioskOrderingEnabled,
  kioskSessionStatusEffect,
  needsTableStandNumber,
  planStorefrontProducts,
  resolveCurrentTable,
  resolveCurrentTableIdentifier,
  selectCurrentOrder,
  selectDynamicQrOrdering,
  selectProductDisplayPrice,
  shouldInitializeMobileOrdering,
  shouldSendDraftOrder,
  shouldUpdateLastOrderChange,
} from './lib/storefront-flow';
export type {
  CartLineFacts,
  CategoryInitFacts,
  OrderChangeEntry,
  TemplateCategoryFacts,
} from './lib/storefront-flow';

export {
  calculateOrderLineTotals,
  checkCartLineAvailability,
  computeCartTotalPriceAndTax,
  computePendingDeltas,
  handleErrorNotificationOutcome,
  matchesPendingPaymentProvider,
  planPendingComboConversion,
  planReapplyPendingDeltas,
  planResetTip,
  selectOrdersToRemoveByAccessTokens,
  syncedOrderSnapshot,
} from './lib/storefront-sync';

export {
  canPrintKioskReceipt,
  confirmationOrderRedirectDecision,
  defaultLanguageReloadDecision,
  kioskBackgroundImageUrl,
  landingHidesProductsLink,
  landingStartPlan,
  paymentAutoSelectsFirstMethod,
  paymentCashMethod,
  paymentShowQrCode,
  productListBackTarget,
  productListCheckoutDisabled,
  productListShowBackButton,
  shouldPrintOrderChanges,
  showDownloadButton,
} from './lib/storefront-pages';
