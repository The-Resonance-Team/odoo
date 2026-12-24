// Public entry point: pure ports of Odoo 20 payment_dpo behavior.
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// controller, ORM records, API calls, views, data and DML are not ported;
// docs/diff/payment_dpo.md maps every method to ported, out of scope or
// unknown.

export type { DpoPaymentStatus } from './lib/const';
export {
  DEFAULT_PAYMENT_METHOD_CODES,
  DPO_API_BASE_URL,
  DPO_PAYMENT_PAGE_URL,
  DPO_PROVIDER_CODE,
  DPO_REQUEST_HEADERS,
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
} from './lib/const';

export {
  buildRequestHeaders,
  buildRequestUrl,
  getDefaultPaymentMethodCodes,
  parseResponseContent,
} from './lib/provider';

export { joinUrl } from './lib/url';

export type {
  DpoAmountData,
  DpoPaymentData,
  DpoPaymentUpdatePlan,
  DpoRenderingValues,
  DpoTokenPayloadInput,
} from './lib/transaction';
export {
  buildTokenPayload,
  extractAmountData,
  extractReference,
  formatServiceDate,
  getPaymentMethodCode,
  getSpecificRenderingValues,
  planPaymentUpdate,
  splitPartnerName,
} from './lib/transaction';

export type { DpoVerifyContext, DpoVerifyPlan, DpoVerifyingTransaction } from './lib/controller';
export {
  DPO_RETURN_URL,
  buildVerifyTokenPayload,
  mergeVerifiedData,
  planVerifyAndProcess,
} from './lib/controller';
