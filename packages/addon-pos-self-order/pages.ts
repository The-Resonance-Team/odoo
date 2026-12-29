// Public entry point: pure cart, product-list, product, receipt/printer, kiosk
// style and router decisions from Odoo 20 pos_self_order JavaScript.
// Implementation lives in lib/ (packages/README.md).

export {
  CART_TIP_PERCENTAGES,
  buildCartTableOptions,
  cartCanChangeQuantity,
  cartCanDeleteLine,
  cartIsCheckout,
  cartIsCustomTip,
  cartLineChangeQty,
  cartLineDisplayPrice,
  cartLineDisplayQty,
  cartOrderNote,
  cartPayButtonPlan,
  cartPayServiceContext,
  cartPresetButtonPlan,
  cartSelectTableEffect,
  cartShowCancelButton,
  cartShowTipSection,
  cartTipAmountForPercent,
  cartVisibleLines,
} from './lib/cart';
export type { CartLineLike } from './lib/cart';

export {
  applyNumberPopupInput,
  barcodeScanOutcome,
  cartDisplayTaxes,
  cartQuantityByProductTemplateId,
  comboPreselectChoiceIndex,
  getCategoryProducts,
  getDraftOrders,
  getOptionalProducts,
  getProductListCategories,
  getProductListSubCategories,
  getTopCategories,
  incrementOptionalProductQty,
  isOptionalProductSelected,
  landingClickMyOrderTarget,
  landingCustomLinkTarget,
  landingShowMyOrderButton,
  languageSwitchPath,
  productCardSelectOutcome,
  productListTotal,
  productPageAddToCartEnabled,
  productPageChangeQuantity,
  productPageFormatName,
  productPageGetSelectedAttributesValues,
  productPageHasMissingAttributeValues,
  selectProductListInitCategory,
} from './lib/product-list';
export type { CategoryNode } from './lib/product-list';

export {
  applyPreparationReceiptSelfOrder,
  applySelfOrderReceiptCondition,
  base64CanvasWidth,
  getTicketSelfOrderStatus,
  getTicketTableTag,
  hideOpenUiButtonForKiosk,
  kioskPrintingLanguageReset,
  printOrderChangesUsesServer,
  selfOrderTrackerCounts,
  selfOrderTrackerIsChecked,
  serverReceiptImagesNeedFallback,
  shouldSubmitQrStandsForm,
  showDynamicQrButton,
  splitPrintersForServer,
  updateSelfCountdownValue,
} from './lib/receipts';
export type { PreparationReceipt } from './lib/receipts';

export {
  expandHexColor,
  generateKioskCss,
  getKioskLuminance,
  hexToRgbString,
  isLightKioskBackground,
  mixHexColors,
  shadeHexColor,
} from './lib/kiosk-style';

export {
  buildRouteDefinition,
  buildRoutePath,
  customLinkIsAbsolute,
  matchRoutePath,
  parseRouteParams,
  posSelfDataDatabaseName,
  posSelfUsesIndexedDb,
} from './lib/router';
export type { RouteDefinition } from './lib/router';
