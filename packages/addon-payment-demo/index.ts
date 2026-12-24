// Public entry point: pure ports of Odoo 20 payment_demo. The Demo provider,
// token and transaction decisions, the controller payload and guard, and the
// payment form and express checkout flow decisions live in lib/ (private,
// packages/README.md). docs/diff/payment_demo.md maps every Odoo item to
// ported, gap or out of scope.

export {
  DEFAULT_PAYMENT_METHOD_CODES,
  DEMO_PROVIDER_CODE,
  DEMO_PROVIDER_FEATURE_SUPPORT,
  DEMO_PROVIDER_LABEL,
  DEMO_PROVIDER_LIVE_ERROR,
  defaultPaymentMethodCodes,
  demoFeatureSupport,
  demoProviderMustNotBeLive,
  isDemoProvider,
} from './lib/provider';
export type { DemoProviderFeatureSupport } from './lib/provider';

export {
  DEMO_SIMULATED_STATES,
  DEMO_SIMULATED_STATE_SELECTION,
  tokenDisplayNameShouldPad,
} from './lib/token';
export type { DemoSimulatedState } from './lib/token';

export {
  actionPaymentData,
  captureRequestData,
  DEMO_ACTION_SIMULATED_STATES,
  demoPaymentErrorMessage,
  extractTokenValues,
  FAKE_PROVIDER_REFERENCE,
  paymentRequestData,
  planApplyUpdates,
  planDemoAction,
  refundRequestData,
  skipsAmountValidation,
  stateAfterSimulatedState,
  voidRequestData,
} from './lib/transaction';
export type {
  ApplyUpdatesOptions,
  ApplyUpdatesPlan,
  DemoAction,
  DemoActionPlan,
  DemoPaymentData,
  DemoTokenValues,
  DemoTransactionState,
  StateDecisionOptions,
} from './lib/transaction';

export {
  buildSimulationPayload,
  DEMO_SIMULATION_URL,
  demoProviderIsUnavailable,
  providerConfigurationError,
} from './lib/portal';
export type { DemoSimulationPayload } from './lib/portal';

export {
  buildExpressDeliveryAddress,
  DEMO_BILLING_ADDRESS,
  DEMO_PHONE,
  firstDeliveryMethodId,
  NO_DELIVERY_METHOD_ERROR,
  prepareInlineFormFlow,
  runsDemoDirectFlow,
  shouldProcessExpressPayment,
  VALIDATION_ERROR_TITLE,
} from './lib/checkout';
export type {
  DemoAddress,
  ExpressDeliveryAddress,
  ExpressShippingInfo,
  InlineFormFlow,
} from './lib/checkout';
