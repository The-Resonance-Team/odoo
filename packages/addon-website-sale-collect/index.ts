// Public entry point: pure ports of Odoo 20 website_sale_collect behavior
// (Click & Collect): pickup location formatting and distance, delivery method
// defaults and constraints, Pay on site provider availability, sale order
// stock checks and pickup/delivery plans, warehouse opening hours, website
// in-store method selection and the product combination-info decisions.
// Implementation lives in lib/ and is private (packages/README.md);
// docs/diff/website-sale-collect.md maps every method to ported, gap or out of
// scope.

export {
  CLICK_AND_COLLECT_SESSION_CACHE_KEY,
  DEFAULT_PAYMENT_METHOD_CODES,
  IN_STORE_DELIVERY_TYPE,
  ON_SITE_CUSTOM_MODE,
  ON_SITE_PROVIDER_CODE,
  OPENING_HOURS_LOOKUP_DAYS,
} from './lib/constants';

export type { GeoPoint } from './lib/geo';
export { calculatePartnerDistance } from './lib/geo';

export type {
  CacDeliveryMethod,
  CacWidgetData,
  ProductStockValues,
  StockProduct,
  StockUnitOfMeasure,
  StockValuesOptions,
} from './lib/stock-values';
export { formatProductStockValues, prepareCacWidgetData } from './lib/stock-values';

export type {
  PickupCoordinates,
  PickupLocationValues,
  WarehouseAddressPartner,
} from './lib/pickup-location';
export { formatPickupLocationValues, resolvePickupCoordinates } from './lib/pickup-location';

export type {
  ClosingLeave,
  ExceptionalClosingDate,
  ExceptionalClosingDatesInput,
  OpeningAttendance,
  PickupAvailabilityData,
  PickupAvailabilityInput,
  PickupNextOpenDateInput,
  WorkInterval,
} from './lib/opening-hours';
export {
  formatDuration,
  formatOpeningHours,
  getExceptionalClosingDates,
  getPickupNextOpenDate,
  localDateInTimeZone,
  preparePickupAvailabilityData,
  selectOpeningHoursTimeZone,
} from './lib/opening-hours';

export type {
  CloseLocationWarehouse,
  CloseLocations,
  CountryChoice,
  CountryRef,
  InStoreCarrier,
  InStoreCreateValues,
  InStoreDefaultValues,
  InStoreRate,
} from './lib/delivery-carrier';
export {
  assembleCloseLocations,
  checkInStoreDmHasWarehousesWhenPublished,
  checkWarehousesHaveSameCompany,
  computeSupportPickupLocations,
  getDeliveryEstimateSupportedTypes,
  getInStoreDefaultVals,
  inStoreRateShipment,
  parseProductId,
  prepareInStoreCreateValues,
  resolveInStoreCompanyId,
  resolvePickupCountryId,
} from './lib/delivery-carrier';

export type {
  PaymentProviderRef,
  ProviderAvailability,
  ProviderAvailabilityConditions,
  ProviderAvailabilityReport,
} from './lib/payment';
export {
  copyPaymentProviderData,
  filterAvailableProviders,
  getDefaultPaymentMethodCodes,
  getPayOnDeliveryMethodCodes,
  getPayOnDeliveryProviderCodes,
} from './lib/payment';

export type { OnSiteStatusMessage, OnSiteStatusMessageInput } from './lib/payment-transaction';
export { getOnSiteStatusMessage } from './lib/payment-transaction';

export { formatGeneral, getShopWarningStock } from './lib/sale-order-line';

export type {
  InsufficientStockInput,
  InsufficientStockLine,
  InsufficientStockProduct,
} from './lib/sale-order-stock';
export {
  canBeDeliveredWith,
  filterFulfillableDeliveryMethods,
  getInsufficientStockData,
  isInStock,
} from './lib/sale-order-stock';

export type {
  CartReadiness,
  CartReadinessInput,
  DeliveryMethodSwitchPlan,
  InStoreDefaultLocationData,
  PendingCacSelection,
  PendingCacSelectionPlan,
  PickupFiscalOrder,
  PickupLocationPlan,
  PickupOrderRef,
  PickupWarehousePlan,
} from './lib/sale-order-delivery';
export {
  checkCartReadyForDelivery,
  planDeliveryMethodSwitch,
  planPendingCacSelection,
  planPickupFiscalPosition,
  planPickupLocation,
  planPickupWarehouse,
  prepareInStoreDefaultLocationData,
} from './lib/sale-order-delivery';

export type { InStoreDeliveryMethodRef, ProductAvailableQtyInput } from './lib/website';
export {
  getMaxInStoreProductAvailableQty,
  getProductAvailableQty,
  selectInStoreDeliveryMethodId,
} from './lib/website';

export type {
  CombinationProduct,
  DeliveryCountryInput,
  DeliveryEstimate,
  InStoreStockSource,
  WebsiteDeliveryMethod,
} from './lib/product-template';
export {
  filterWebsiteDeliveryMethods,
  hasInStoreCombinationInfo,
  selectDeliveryCountry,
  selectFastestDeliveryMethod,
  selectInStoreStockSource,
} from './lib/product-template';

export type { InStoreDeliveryMethodsAction } from './lib/res-config-settings';
export { inStoreDeliveryMethodsAction } from './lib/res-config-settings';
