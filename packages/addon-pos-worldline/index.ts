// Public entry point: pure ports of Odoo 20 pos_worldline behavior on
// pos.payment.method, WorldlineApiRequest and the /pos_worldline/webhook
// controller. Implementation lives in lib/ and is private (packages/README.md).
//
// The HTTP transport (requests.post), ORM access, cryptographic signing
// primitives, bus notifications and the OWL/frontend assets are not ported;
// the pure request/response decisions and webhook validation logic are.
// docs/diff/pos_worldline.md maps every method to ported, gap or out of scope.

export type {
  Id,
  WorldlineNotification,
  WorldlinePaymentResult,
  WorldlineStatusResult,
  WorldlineTransactionType,
  WorldlineWebhookPayload,
} from './lib/types';

export {
  INTEGRATOR_ID,
  NUMBER_OF_RETRIES,
  PROD_BASE_URL,
  PROTOCOL_VERSION,
  SALE_SOFTWARE_VERSION,
  TEST_BASE_URL,
  TIMEOUT_MS,
  WEBHOOK_ACCEPTED_MESSAGE_FUNCTIONS,
  WORLDLINE_PROVIDER,
  WORLDLINE_TEST_IMAGE_PATH,
  WORLDLINE_WEBHOOK_PATH,
} from './lib/constants';

export type { WorldlineRequestConfig } from './lib/request';
export {
  buildAuthHeaders,
  buildCancelJson,
  buildHeader,
  buildImageScreenJson,
  buildPoiEnvironment,
  buildRequestUrl,
  buildStatusJson,
  buildTransactionJson,
  buildWebhookPayload,
  buildWebhookUrl,
  getTimeoutMessage,
  getWorldlineBaseUrl,
} from './lib/request';

export {
  getAuthorisationResult,
  getWorldlineErrorMessage,
  getWorldlinePaymentResult,
  interpretTransactionStatusResult,
  isWorldlineApproved,
} from './lib/result';

export type { WebhookDecision } from './lib/webhook';
export {
  decideWebhook,
  extractWebhookExchangeId,
  extractWebhookMessageFunction,
  isAcceptedWebhookMessageFunction,
} from './lib/webhook';

export {
  buildWorldlineNotification,
  canSendWorldlineRequest,
  computeWorldlineWebhookUrl,
  getWorldlineCurrency,
  planWorldlineTestAction,
  worldlineAccessErrorMessage,
} from './lib/payment-method';
