// Public entry point: pure ports of Odoo 20 pos_self_order Python model,
// settings, web and validation behavior. Implementation lives in lib/ and is
// private (packages/README.md); ./orders, ./storefront, ./pages and
// ./controllers are the order, storefront-JavaScript and HTTP entry points.
// docs/diff/pos_self_order.md maps every method.

export type {
  CustomLinkStyle,
  PresetServiceAt,
  SelfOrderingMode,
  SelfOrderingServiceMode,
} from './lib/selections';
export {
  CUSTOM_LINK_STYLES,
  DEFAULTS,
  ORDER_SOURCES,
  PRESET_SERVICE_AT_SELECTION,
  SELF_ORDERING_MODES,
  SELF_ORDERING_MODE_SELECTION,
  SELF_ORDERING_PAY_AFTER_SELECTION,
  SELF_ORDERING_SERVICE_MODES,
  SELF_ORDERING_SERVICE_MODE_SELECTION,
  SELF_ORDERING_STATUS_SELECTION,
  SNOOZE_SELF_ORDERING_TYPE,
} from './lib/selections';
export { SelfOrderUserError, SelfOrderValidationError } from './lib/errors';

export {
  ADD_WRITE_DATE,
  CUSTOM_LINK_SELF_FIELDS,
  POS_CONFIG_KIOSK_RELOAD_FIELDS,
  POS_CONFIG_SELF_DATA_FIELDS,
  POS_ORDER_SELF_FIELDS,
  POS_PRESET_LOAD_EXTRA_FIELDS,
  POS_PRESET_SELF_EXTRA_FIELDS,
  POS_SAFE_PAYMENT_FIELDS,
  POS_SELF_DATA_MODELS,
  POS_SESSION_SELF_FIELDS,
  RES_COUNTRY_SELF_EXTRA_FIELDS,
  RES_PARTNER_SELF_FIELDS,
  RESTAURANT_FLOOR_SELF_FIELDS,
  RESTAURANT_TABLE_SELF_FIELDS,
  SELF_ORDER_XML_IDS,
  appendWriteDate,
  customLinkSelfDomain,
  emptyDomain,
  mailTemplateLoadDomain,
  posPresetSelfDomain,
  posSessionSelfDomain,
  productTagSelfDomain,
} from './lib/fields';

export {
  SPLASH_BACKGROUND,
  SPLASH_IMAGE_NAMES,
  applySelfOrderingWriteTransitions,
  checkSelfOrderingDefaultUser,
  computeSelfOrderingMode,
  computeSelfOrderingStatus,
  defaultSelfOrderingMode,
  defaultSelfOrderingPayAfter,
  defaultSelfOrderingServiceMode,
  defaultSplashHomeCommands,
  isDefaultUserCandidate,
  isKioskConfigReload,
  prepareSplashScreenVals,
  selectSelfOrderDefaultUser,
  selfOrderingModeSelection,
  selfOrderingPayAfterSelection,
  selfOrderingServiceModeSelection,
} from './lib/config-defaults';
export type {
  SelfOrderingUserCandidate,
  SelfOrderingWriteState,
  SelfOrderingWriteVals,
} from './lib/config-defaults';

export {
  buildPosQrOrderTableData,
  buildQrCodeData,
  canUseCashPaymentMethod,
  closeUiTarget,
  computeSelfOrderingUrl,
  draftOrderIdsForKioskClose,
  filterSelfPaymentMethods,
  getDynamicQrUrl,
  getKioskUrl,
  getSelfOrderRoute,
  hasValidSelfPaymentMethod,
  isDynamicQrUrlEligible,
  isKioskMode,
  onboardingKioskScenarioAllowed,
  planCustomOrderLink,
  previewSelfOrderAppAction,
  qrArchiveName,
  selfOrderLinkTitle,
  selfOrderProductsUrl,
  shouldNotifySessionStateChanged,
} from './lib/config-routes';
export type {
  CashPaymentMethodFacts,
  DynamicQrOrderFacts,
  QrFloor,
  SelfPaymentMethod,
} from './lib/config-routes';

export { computeCustomLinkHtml, escapeMarkup, isValidCustomLinkStyle } from './lib/custom-link';

export {
  ADDRESS_FIELDS,
  IMPERIAL_COUNTRY_CODES,
  canReturnPresetImageContent,
  computeDeliveryFromAddress,
  defaultDeliveryDistanceUnit,
  deliveryFromAddressParts,
  displayBigTrackingNumber,
  formatPresetDate,
  localizePresetDeliveryAddress,
  planPresetAddressDefaults,
  presetNeedsEmail,
  presetNeedsPhone,
  presetSlotPrefix,
  serviceAtTable,
  sortRestaurantTables,
} from './lib/preset';
export type { CompanyAddressValues, GeoAddressInput, PresetAddressValues } from './lib/preset';

export {
  DELIVERY_ADDRESS_MESSAGES,
  EARTH_RADIUS_KM,
  MILES_TO_KM,
  checkDeliveryAddressForPartner,
  deliveryMaxDistanceKm,
  haversineDistanceKm,
} from './lib/delivery';
export type { DeliveryAddressError } from './lib/delivery';

export {
  applyKioskModeOnchange,
  applyPayAfterModeOnchange,
  applyServiceModeOnchange,
  checkSettingsDefaultUserOnchange,
  customLinkAction,
  posCloseUiTarget,
  posPricelistCurrencyRestriction,
  syncKioskDefaultLanguage,
} from './lib/settings';
export type { KioskSettingsState, SettingsPaymentMethod } from './lib/settings';

export {
  buildQrCodesPageData,
  decodeUrl,
  getPosQrStandsAction,
  planQrCodesZip,
  splitEvery,
  validateQrGenerationMode,
  validateQrGenerationTables,
} from './lib/qr';
export type { QrFloorInfo, QrTableInfo } from './lib/qr';

export {
  getNearestLang,
  getScopedAppIcons,
  getScopedAppName,
  getViewXmlIdsToLoad,
  isEntryConfigAccessible,
  parseEntryConfigId,
  resolveEntryConfigAccessToken,
  scopedAppIconPngTarget,
  selectEntryTable,
  unquotePath,
} from './lib/web';
export type { EntryTable, ScopedAppIcon } from './lib/web';

export {
  canReturnPosCategoryImageContent,
  canReturnProductImageContent,
  canReturnProductTagImageContent,
  canReturnProductTemplateImageContent,
  collectSelfOrderProductTemplateIds,
  computeSelfOrderVisible,
  isProductTemplateIncludedInSelfOrderDomain,
  selfOrderAvailableAfterWrite,
  shouldNotifyProductAvailability,
  sortSelfOrderProducts,
} from './lib/product-access';
export type { SelfOrderSortProduct } from './lib/product-access';
