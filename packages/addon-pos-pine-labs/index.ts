// Public entry point: pure ports of Odoo 20 pos_pine_labs behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: Pine Labs POS payment request building and response mapping (make
// payment, fetch status, cancel), endpoint allowlist, request body and URL
// selection, INR currency constraint, and the terminal-provider selection
// extension. The HTTP transport (requests.post), ORM fields, views, assets,
// the OWL frontend payment interface and polling are out of scope;
// docs/diff/pos_pine_labs.md maps every method.

export type {
  PineLabsAllowedPaymentMode,
  PineLabsApiResponse,
  PineLabsCancelData,
  PineLabsCancelResult,
  PineLabsEndpoint,
  PineLabsFetchStatusData,
  PineLabsFetchStatusResult,
  PineLabsMakePaymentData,
  PineLabsMakePaymentResult,
  PineLabsPaymentMethodConfig,
  PineLabsRequestBody,
} from './lib/pine-labs';

export {
  ALLOWED_ENDPOINTS,
  ALLOWED_PAYMENT_MODES,
  ALLOWED_PAYMENT_MODES_MAPPING,
  PINE_LABS_AUTO_CANCEL_DURATION_MIN,
  PINE_LABS_CANCEL_NOTIFICATION,
  PINE_LABS_DEFAULT_ERROR,
  PINE_LABS_INR_ONLY_ERROR,
  PINE_LABS_PROD_URL,
  PINE_LABS_UAT_URL,
  REQUEST_TIMEOUT_SECONDS,
  assertAllowedEndpoint,
  buildPineLabsRequest,
  getPineLabsUrl,
  isAllowedEndpoint,
  mapCancelPaymentResponse,
  mapFetchPaymentStatusResponse,
  mapMakePaymentResponse,
  pineLabsRequestBody,
  resolveAllowedPaymentMode,
  resolveAutoCancelDurationMinutes,
} from './lib/pine-labs';

export {
  buildCancelPaymentRequest,
  buildFetchPaymentStatusRequest,
  buildMakePaymentRequest,
  checkPineLabsTerminal,
  isPineLabsInrCurrencyAllowed,
  pineLabsProviderSelection,
} from './lib/pine-labs.requests';

export type { PineLabsTerminalRecord } from './lib/pine-labs.requests';
