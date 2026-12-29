// Public entry point: pure ports of Odoo 20 `payment_ecpay` behavior.
//
// The ECPay provider decisions, CheckMacValue signature, redirect-form payload,
// notification parsing/update plans and webhook/return route decisions live in
// `lib/` and are private (packages/README.md). This file is the only public
// surface. ORM writes, HTTP routes, views, data files and the provider-specific
// hooks not present in the addon are not ported; docs/diff/payment-ecpay.md
// maps every method to ported, gap or out of scope.

// const.py
export {
  DEFAULT_PAYMENT_METHOD_CODES,
  LANGUAGE_CODES_MAPPING,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_METHODS_RESPONSE_MAPPING,
  PAYMENT_RETURN_ROUTE,
  SUCCESS_CODE_MAPPING,
  WEBHOOK_ROUTE,
} from './lib/const';

// Signature (payment_provider.py)
export type { EcpayScalar } from './lib/signature';
export { computeEcpayCheckMacValue, quotePlus } from './lib/signature';

// payment.provider
export {
  ECPAY_PRODUCTION_API_URL,
  ECPAY_PROVIDER_CODE,
  ECPAY_STAGE_API_URL,
  getEcpayApiUrl,
  getEcpayDefaultPaymentMethodCodes,
} from './lib/provider';

// payment.transaction
export type {
  EcpayAmountData,
  EcpayRenderingInput,
  EcpayRenderingValues,
  EcpayUpdatePlan,
} from './lib/transaction';
export {
  allMappedEcpayPaymentMethodCodes,
  buildEcpayRenderingValues,
  computeEcpayReference,
  computeIgnoredPaymentMethods,
  extractEcpayAmountData,
  extractEcpayReference,
  formatEcpayTradeDate,
  planEcpayTransactionUpdate,
} from './lib/transaction';

// Controller / webhook decisions
export {
  PAYMENT_STATUS_REDIRECT,
  WEBHOOK_ACK,
  shouldProcessReturnNotification,
  shouldProcessWebhookNotification,
  verifyEcpayNotificationSignature,
} from './lib/webhook';
