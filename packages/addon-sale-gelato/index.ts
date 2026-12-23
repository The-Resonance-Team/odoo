// Public entry point: pure ports of Odoo 20 sale_gelato behavior (address
// checks and payloads, delivery decisions, order and item payloads, template
// attribute and print-image planning, webhook decisions, API request plans).
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/sale_gelato.md maps every Odoo method to its port or gap.

export {
  COUNTRIES_WITHOUT_ZIPCODE,
  DEFAULT_GELATO_SHIPPING_SERVICE_TYPE,
  GELATO_ADDRESS_MAX_LENGTHS,
  GELATO_COMPANY_FIELDS,
  GELATO_CONFIG_SETTINGS_RELATED_FIELDS,
  GELATO_DELIVERY_TYPE,
  GELATO_DELIVERY_TYPE_SELECTION,
  GELATO_FULFILLMENT_STATUSES,
  GELATO_PRINT_AREA_ALIASES,
  GELATO_PRINT_IMAGE_DOMAIN,
  GELATO_PRODUCT_DOCUMENT_EXCLUDED_DOMAIN,
  GELATO_REQUIRED_ADDRESS_FIELDS,
  GELATO_SHIPPING_SERVICE_TYPES,
  GELATO_VARIANT_TEMPLATE_RELATED_FIELDS,
  GELATO_WEBHOOK_EVENT,
} from './lib/constants';
export type { GelatoFulfillmentStatus, GelatoShippingServiceType } from './lib/constants';

export type { GelatoAddress } from './lib/address';
export {
  checkGelatoAddressCompleteness,
  checkGelatoAddressLength,
  isCountryWithoutZipcode,
  prepareGelatoAddressPayload,
  splitPartnerName,
  validateGelatoAddress,
} from './lib/address';

export type { GelatoAddressPayload, GelatoFilePayload, GelatoItemPayload } from './lib/types';

export type {
  GelatoHttpMethod,
  GelatoNetworkError,
  GelatoRequestInput,
  GelatoRequestPlan,
  GelatoResponseInput,
  GelatoResponseResult,
} from './lib/request';
export {
  GELATO_CONNECTION_ERROR_MESSAGE,
  interpretGelatoResponse,
  planGelatoRequest,
} from './lib/request';

export type {
  CarrierLike,
  GelatoQuote,
  GelatoQuotePayload,
  GelatoRateShipmentInput,
  GelatoShipmentMethod,
  GelatoShippingRate,
} from './lib/delivery';
export {
  buildGelatoQuotePayload,
  computeGelatoRateShipment,
  computeGelatoShippingRate,
  filterCarriersForOrder,
  GELATO_DELIVERY_METHOD_UNAVAILABLE_MESSAGE,
  InvalidGelatoSourceError,
  isCarrierAvailableForOrder,
  isGelatoOrderSource,
} from './lib/delivery';

export type {
  GelatoAddressWarning,
  GelatoItemLineInput,
  GelatoOrderPayload,
} from './lib/sale-order';
export {
  buildGelatoOrderPayload,
  checkGelatoProductMixing,
  checkGelatoProductsConfigured,
  computeShowShipButton,
  hasGelatoProduct,
  MIXED_GELATO_PRODUCTS_MESSAGE,
  planGelatoOrderConfirmation,
  planGelatoShippingAddressWarning,
  prepareGelatoItemsPayload,
  selectGelatoShipmentMethodUid,
  shouldPresetGelatoCarrier,
  UNCONFIGURED_GELATO_PRODUCT_MESSAGE,
} from './lib/sale-order';

export type {
  GelatoImagePlaceholder,
  GelatoPrintImage,
  GelatoProductDocument,
  GelatoTemplateImagesInfo,
  GelatoVariantImageCommand,
  GelatoVariantImagePlan,
} from './lib/product-images';
export {
  computeGelatoMissingImages,
  GelatoPrintImageError,
  normalizeGelatoPrintArea,
  planGelatoPrintImageNames,
  planVariantGelatoImages,
  prepareGelatoFilePayload,
} from './lib/product-images';

export type { GelatoNotificationAction } from './lib/notifications';
export {
  buildGelatoSyncNotification,
  buildGelatoVariantImagesNotification,
} from './lib/notifications';

export type {
  GelatoAttribute,
  GelatoAttributeLine,
  GelatoAttributeState,
  GelatoAttributeSyncInput,
  GelatoAttributeSyncResult,
  GelatoAttributeValue,
  GelatoExistingVariant,
  GelatoTemplateInfo,
  GelatoVariantInfo,
  GelatoVariantOption,
  GelatoVariantUid,
} from './lib/attribute-sync';
export { syncGelatoTemplateAttributes } from './lib/attribute-sync';

export type {
  GelatoSignatureCheck,
  GelatoWebhookEventData,
  GelatoWebhookFulfillment,
  GelatoWebhookItem,
  GelatoWebhookPlan,
} from './lib/webhook';
export {
  checkGelatoWebhookSignature,
  extractGelatoTrackingData,
  parseGelatoOrderReferenceId,
  planGelatoWebhook,
} from './lib/webhook';
