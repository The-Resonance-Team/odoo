// Public entry point: pure ports of Odoo 20 website_sale_delivery behavior, now
// part of website_sale (delivery estimate settings, delivery amount and rate
// display, delivery method selection and delivery-line plans, express checkout
// pricing and checkout delivery values). Implementation lives in lib/ and is
// private (packages/README.md). ORM writes, controllers, routes, templates,
// views, data and frontend JS are not ported; docs/diff/website-sale-delivery.md
// maps every method to ported, gap or out of scope.

export type { DeliveryEstimateSettings, DeliveryTypeWritePlan } from './lib/delivery-carrier';
export {
  defaultEstimateDateFormat,
  DELIVERY_ESTIMATE_SUPPORTED_TYPES,
  formatEstimateDeliveryDate,
  getDeliveryEstimateSupportedTypes,
  getEstimateDeliveryDays,
  planDeliveryTypeWrite,
} from './lib/delivery-carrier';

export type { DeliveryLineAmount, DeliveryRateDisplay } from './lib/delivery-amount';
export {
  computeAmountDelivery,
  computeDeliveryRateDisplay,
  computeOrderSummaryDelivery,
} from './lib/delivery-amount';

export type { DeliveryRate, SetDeliveryMethodPlan } from './lib/delivery-method';
export {
  buildDeliveryMethodsDomain,
  planSetDeliveryMethod,
  planUpdateCartTaxesAndPrices,
  planVerifyCartAfterUpdate,
  PRICES_CHANGED_ALERT,
  selectDeliveryMethods,
  shouldRefreshDeliveryMethodOnAddressChange,
} from './lib/delivery-method';

export type {
  ExpressCheckoutMethodFacts,
  ExpressCheckoutMethodPrice,
  PricedDeliveryMethod,
  RateTaxTotals,
} from './lib/delivery-rate';
export {
  applyRateTaxes,
  buildExpressCheckoutMethods,
  buildExpressCheckoutResponse,
  selectCheapestDeliveryMethodId,
  selectExpressCheckoutDeliveryMethods,
  sortDeliveryMethodsByPrice,
} from './lib/delivery-rate';

export type { OdooDomainTerm } from './lib/odoo-domain';

export {
  canSkipDeliveryStep,
  CHANGE_DELIVERY_METHOD_ERROR,
  checkCanChangeDeliveryMethod,
  checkDeliveryRateRequest,
  DELIVERY_METHOD_NOT_COMPATIBLE_ERROR,
  EMPTY_CART_ERROR,
  getDeliveryFormValues,
  OPEN_TRANSACTION_STATES,
  shouldRefreshDeliveryMethodOnCheckout,
  useDeliveryAsBilling,
} from './lib/delivery-checkout';
