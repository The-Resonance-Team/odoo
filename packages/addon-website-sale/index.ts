// Public entry point: pure ports of Odoo 20 website_sale behavior (checkout
// steps and alerts, catalog categories, pricelist availability, ribbons,
// wishlists, withdrawal requests, attribute display, cart readiness, cart line
// display and Google Merchant Center feed values). Implementation lives in
// lib/ and is private (packages/README.md). Controllers, routes, views, ORM
// writes, mail/UTM wiring and assets are not ported; docs/diff/website-sale.md
// maps every method to ported, gap or out of scope.

export type { CheckoutAlert, CheckoutAlertLevel } from './lib/checkout-alerts';
export {
  addCheckoutAlert,
  CHECKOUT_ALERT_LEVEL_SEQUENCE,
  clearCheckoutAlerts,
  getCheckoutAlerts,
  getMaxCheckoutAlertLevel,
  joinCheckoutAlertMessages,
} from './lib/checkout-alerts';

export type {
  CheckoutAddressFacts,
  CheckoutCompletion,
  CheckoutOrderFacts,
  CheckoutProgress,
  CheckoutStep,
  CheckoutStepFilter,
} from './lib/checkout-steps';
export {
  BILLING_ADDRESS_WARNING,
  checkCheckoutStepCompletion,
  checkShopAddressCompletion,
  checkShopCartCompletion,
  checkShopCheckoutCompletion,
  checkShopPaymentCompletion,
  DELIVERY_ADDRESS_WARNING,
  filterCheckoutSteps,
  getNextSteps,
  getPreviousSteps,
  getStepByHref,
  validateCheckoutProgress,
} from './lib/checkout-steps';

export type { CheckoutStepValues, ExtraStepCategoryInput } from './lib/checkout-breadcrumb';
export {
  cartHasExtraStepCategory,
  EXTRA_INFO_STEP_HREF,
  getAllowedCheckoutSteps,
  getBreadcrumbCheckoutSteps,
  getCheckoutStepValues,
  getNextBreadcrumbStepHref,
} from './lib/checkout-breadcrumb';

export type { SearchDetailField } from './lib/public-category';
export {
  buildCategoryWebsiteUrl,
  computeCategoryDisplayName,
  computeCategoryWebsiteUrl,
  computeNotInShop,
  computeParentsAndSelf,
  expandParentPaths,
  formatSnippetCategory,
  getPublicCategorySearchDetail,
  isAvailableSnippetCategory,
  renderPublicCategorySearchResult,
} from './lib/public-category';

export type {
  CountryGroupFacts,
  PricelistFacts,
  PricelistSelectionInput,
  WebsiteRef,
} from './lib/pricelist-availability';
export {
  getDefaultWebsiteId,
  getWebsitePricelistsDomain,
  isPricelistAvailableInCountry,
  isPricelistAvailableOnWebsite,
  selectWebsitePricelistIds,
} from './lib/pricelist-availability';

export type { OdooDomainTerm } from './lib/odoo-domain';

export type { ProductRibbonFacts, RibbonPriceData, RibbonProductFacts } from './lib/product-ribbon';
export { getRibbonCssClasses, isRibbonApplicableFor, selectRibbon } from './lib/product-ribbon';

export type {
  CurrentWishlistInput,
  WishlistItemFacts,
  WishlistItemValues,
  WishlistMergePlan,
  WishlistProductFacts,
} from './lib/wishlist';
export {
  getWishlistGcCutoff,
  isInWishlist,
  planSessionWishlistMerge,
  prepareWishlistItemValues,
  selectCurrentWishlist,
} from './lib/wishlist';

export type { WithdrawalFormInput, WithdrawalOrderLookup } from './lib/withdrawal';
export {
  buildWithdrawalLogMessage,
  escapeLikeValue,
  getOrderLookupDomain,
  getWebsiteFormSignatureFields,
  getWithdrawalBlacklistedFields,
  getWithdrawalGcCutoff,
  MAGIC_COLUMNS,
  normalizeWithdrawalFormInput,
  WITHDRAWAL_LOG_HEADER,
  WITHDRAWAL_ORDER_NOT_FOUND_MESSAGE,
} from './lib/withdrawal';

export type {
  AttributeCategoryFacts,
  AttributeCategoryGroup,
  AttributeExtraPriceInput,
  AttributeFacts,
  AttributeLineFacts,
  AttributeLineGroup,
  AttributeValueFacts,
} from './lib/attribute-display';
export {
  computeAttributeValueExtraPrice,
  DIRECT_MAPPED_ATTRIBUTE_IDENTIFIERS,
  prepareCategoriesForDisplay,
  prepareSingleValueForDisplay,
  splitStandardFromCustomAttributes,
} from './lib/attribute-display';

export type {
  CartCheckResult,
  CartFacts,
  CartLineAlert,
  CartLineFacts,
  CommitmentDateCheck,
} from './lib/cart-readiness';
export {
  allProductAvailable,
  COMMITMENT_DATE_UNAVAILABLE_MULTIPLE,
  COMMITMENT_DATE_UNAVAILABLE_SINGLE,
  DELIVERY_METHOD_UNAVAILABLE_ALERT,
  getAmountTotalExcludingDelivery,
  getCartQuantity,
  getNonDeliveryLines,
  getPreferredDeliveryMethod,
  getPreventedSaleLines,
  getRemainingMinimumQty,
  getUpdatePricesLines,
  hasDeliverableProducts,
  isAnonymousCart,
  isCartReadyForCheckout,
  isCartReadyForDelivery,
  isCartReadyForPayment,
  isCommitmentDateValid,
  MINIMUM_QTY_ALERT,
  NO_DELIVERY_METHOD_ALERT,
  NO_STOCK_ALERT,
  PREVENTED_SALE_LINE_ALERT,
  PREVENTED_SALE_ORDER_ALERT,
  roundUpAwayFromZero,
} from './lib/cart-readiness';

export type { CartDisplayLine, DisplayedUnitPriceInput } from './lib/sale-line';
export {
  computeNameShort,
  formatOdooGeneral,
  getCartDisplayPrice,
  getDescriptionFollowingLines,
  getDisplayedQuantity,
  getDisplayedUnitPrice,
  getLineHeader,
  getMaxAvailableQty,
  getMaxLineQty,
  getMinimumQtyReachedMessage,
  getOrderDate,
  getShopWarningMinimumQty,
  getShopWarningStock,
  getStrikethroughPrice,
  isReorderAllowed,
  isSellable,
  roundHalfEven,
  showLineInCart,
} from './lib/sale-line';

export type { GmcAdditionalInfoInput, GmcCombinationInfo, GmcCurrency } from './lib/product-feed';
export {
  computeFeedLangId,
  computeFeedUrl,
  formatGmcEffectiveDate,
  formatGmcPrice,
  GMC_SUPPORTED_UOM,
  isZeroAtPrecision,
  prepareGmcAdditionalInfo,
  prepareGmcIdentifier,
  prepareGmcImageLinks,
  prepareGmcPriceInfo,
  prepareGmcStockInfo,
  prepareGmcWeightInfo,
  roundHalfUp,
  urljoin,
} from './lib/product-feed';
