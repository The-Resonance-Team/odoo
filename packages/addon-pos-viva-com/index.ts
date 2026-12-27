// Public entry point: pure ports of Odoo 20 pos_viva_com behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// The ORM models, HTTP calls, webhook dispatch, frontend JS and the Odoo
// controllers are out of scope; docs/diff/pos_viva_com.md maps every method.

export {
  VIVA_COM_PROVIDER,
  VIVA_COM_REQUIRED_CREDENTIALS,
  VIVA_COM_TRANSACTION_PAYMENT_CREATED_EVENT,
  buildVivaComRedirectLink,
  computeVivaComWebhookEndpoint,
  getVivaComApiEndpoint,
  getVivaComBearerAuthHeader,
  getVivaComBearerTokenEndpoint,
  getVivaComEndpoints,
  getVivaComTransactionEndpoint,
  hasVivaComCredentials,
  parseMerchantTrns,
} from './lib/viva-com';
export type {
  ParsedMerchantTrns,
  VivaComCredential,
  VivaComEndpoints,
} from './lib/viva-com';

export {
  buildVivaComMismatchNotification,
  decideVivaComCallbackOutcome,
  findVivaComMismatch,
  hasValidVivaComTransaction,
  verifyVivaComTransactions,
} from './lib/transaction-verification';
export type {
  VivaComCallbackOutcome,
  VivaComMismatchNotification,
  VivaComTransactionRecord,
  VivaComTransactionStatus,
  VivaComVerifyInput,
} from './lib/transaction-verification';
