// Public entry point: pure ports of Odoo 20 delivery behavior
// (delivery.carrier matching, pricing and onchanges, delivery.price.rule
// computes, the sale.order / sale.order.line delivery extensions, the delivery
// wizards, the payment extensions and the module/category helpers).
// Implementation lives in lib/ and is private (packages/README.md). The ORM
// writes, mail, UTM wiring, views and data are not ported; docs/diff/delivery.md
// maps every method to ported, gap or out of scope.

export type {
  CarrierPartner,
  CarrierSource,
  CarrierSourceLine,
  DeliveryCarrierRestrictions,
} from './lib/carrier-match';
export {
  checkCarrierTags,
  filterAvailableCarriers,
  isCarrierAvailableForOrder,
  matchCarrier,
  matchCarrierAddress,
  matchCarrierExcludedTags,
  matchCarrierMustHaveTags,
  matchCarrierVolume,
  matchCarrierWeight,
  matchZipPrefixes,
} from './lib/carrier-match';

export type {
  CountryOnchangeInput,
  CountryOnchangeResult,
  CountryOnchangeState,
  InstallMoreProviderAction,
} from './lib/carrier-config';
export {
  buildInstallMoreProviderAction,
  computeCanGenerateReturn,
  computeDeliveryCurrencyId,
  computeSupportsCashOnDelivery,
  computeSupportsShippingInsurance,
  DELIVERY_PROVIDER_EXCLUDE_APPS,
  onchangeCanGenerateReturn,
  onchangeCountryIds,
  onchangeIntegrationLevel,
  onchangeReturnLabelOnDelivery,
  planDeliveryTypeWrite,
  toggleDebug,
  toggleProdEnvironment,
} from './lib/carrier-config';

export type {
  ConvertCurrency,
  DeliveryPriceDict,
  DeliveryPriceLine,
  DeliveryPriceRule,
} from './lib/carrier-price';
export {
  applyCarrierMargins,
  comparePriceRule,
  computePriceAvailable,
  computePriceDict,
  computePriceFromRules,
  convertCarrierCurrency,
} from './lib/carrier-price';

export type { ShipmentRateValues } from './lib/carrier-rate';
export {
  computeBaseOnRuleRateShipment,
  computeCarrierDisplayName,
  computeDeliveryCost,
  computeFixedPrice,
  computeFixedRateShipment,
  planRateShipment,
  setProductFixedPrice,
} from './lib/carrier-rate';

export { formatPythonFloat2 } from './lib/python-format';

export { VARIABLE_SELECTION, computePriceRuleName, computeVariableUnit } from './lib/price-rule';

export { normalizeZipPrefix, planZipPrefixCreate, planZipPrefixWrite } from './lib/zip-prefix';
export type { ZipPrefixValues } from './lib/zip-prefix';

export type {
  DeliveryNoteWizardAction,
  DeliverySaleLine,
  OpenDeliveryWizardAction,
  RemoveDeliveryLinePlan,
} from './lib/sale-order';
export {
  computeAmountTotalWithoutDelivery,
  computeDeliverySet,
  computeIsAllService,
  computeShowShipButton,
  getUpdatePricesLines,
  onchangeOrderLine,
  planOpenDeliveryNoteWizard,
  planOpenDeliveryWizard,
  planRemoveDeliveryLine,
} from './lib/sale-order';

export type { DeliveryLineVals } from './lib/delivery-line';
export { computeShippingWeight, prepareDeliveryLineVals } from './lib/delivery-line';

export {
  canBeInvoicedAlone,
  checkLineUnlink,
  computeAccrualDomain,
  computePricelistItemId,
  computeSaleLineProductQty,
  getInvalidDeliveryWeightLines,
  isDeliveryLine,
  planDeliveryLineUnlink,
} from './lib/sale-order-line';

export type {
  DeliveryRateValues,
  DeliveryVals,
  DeliveryValsState,
  OnchangeOrderIdResult,
} from './lib/choose-carrier';
export {
  computeAvailableCarrierIds,
  computeCarrierDeliveryRate,
  computeInvoicingMessage,
  computeShowDeliveryRatesButton,
  getWizardCarrierRate,
  handleDeliveryVals,
  planButtonConfirm,
  planOnchangeOrderId,
  planOnchangeTotalWeight,
  planUpdatePrice,
  retrieveDeliveryRate,
  setDeliveryVals,
} from './lib/choose-carrier';

export {
  computeNoteLineProductUomQty,
  computeRemainingQtyToShip,
  computeTrackingUrl,
  getReportLang,
  planDeliveryNoteConfirm,
} from './lib/delivery-note';

export {
  computeDefaultPaymentMethodCodes,
  DEFAULT_PAYMENT_METHOD_CODES,
  filterAvailableProviders,
  filterPendingPayOnDelivery,
  getCashOnDeliveryUnavailabilityReason,
  getPayOnDeliveryMethodCodes,
  getPayOnDeliveryProviderCodes,
  planPostProcess,
  planProviderCopyData,
  shouldCreatePayment,
} from './lib/payment';

export {
  checkDeliveryCategoryUnlink,
  getTranslationFrontendModulesName,
  planActionViewDeliveryMethods,
} from './lib/module';
