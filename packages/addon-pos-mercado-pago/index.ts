// Public entry point: pure ports of Odoo 20 pos_mercado_pago behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: Mercado Pago POS constants and request/response decisions, payment
// method provider/actions and order/refund/terminal decisions, and the
// webhook parse, signature, routing and notification decisions. The HTTP
// transport, ORM writes, bus notifications, controllers, views, assets and
// data are out of scope; docs/diff/pos_mercado_pago.md maps every method.

export {
  MERCADO_PAGO_API_ENDPOINT,
  MERCADO_PAGO_REQUEST_TIMEOUT_SECONDS,
  MERCADO_PAGO_PLATFORM_ID,
  MERCADO_PAGO_WEBHOOK_ROUTE,
  MERCADO_PAGO_PROVIDER_CODE,
  MERCADO_PAGO_PROVIDER_LABEL,
  MERCADO_PAGO_PROVIDER_SELECTION,
  MERCADO_PAGO_SELF_ORDER_ACTIONS,
  MERCADO_PAGO_EXTERNAL_REFERENCE_PATTERN,
} from './lib/constants';

export type {
  MercadoPagoErrorResponse,
  MercadoPagoHeaderInput,
  MercadoPagoRawResponse,
} from './lib/request';
export {
  buildMercadoPagoUrl,
  buildMercadoPagoHeaders,
  normalizeMercadoPagoResponse,
  mercadoPagoConnectionErrorMessage,
  mercadoPagoDecodeErrorMessage,
  mercadoPagoErrorResponse,
} from './lib/request';

export type {
  MercadoPagoProviderSelection,
  ForcePdvPayload,
  MercadoPagoOrderCreateInput,
  MercadoPagoOrderCreatePayload,
  MercadoPagoPayment,
  MercadoPagoOrder,
  MercadoPagoRefundPlan,
  MercadoPagoTerminal,
  FindMercadoPagoTerminalResult,
} from './lib/payment-method';
export {
  appendMercadoPagoProvider,
  appendMercadoPagoSelfOrderActions,
  canAccessMercadoPago,
  computeMercadoPagoWebhookEndpoint,
  buildForcePdvPayload,
  isForcePdvSuccess,
  buildMercadoPagoOrderPayload,
  extractMercadoPagoPaymentId,
  planMercadoPagoRefund,
  findMercadoPagoTerminal,
  shouldResolveTerminalOnWrite,
} from './lib/payment-method';

export type {
  MercadoPagoExternalReference,
  MercadoPagoWebhookParseErrorReason,
  MercadoPagoWebhookParseResult,
  MercadoPagoWebhookRequest,
  MercadoPagoWebhookRouteResult,
} from './lib/webhook';
export {
  parseMercadoPagoSignature,
  parseMercadoPagoExternalReference,
  parseMercadoPagoWebhook,
  buildMercadoPagoWebhookSignatureTemplate,
  computeMercadoPagoWebhookSignature,
  verifyMercadoPagoWebhookSignature,
  resolveMercadoPagoWebhookRoute,
  buildMercadoPagoWebhookNotification,
} from './lib/webhook';
