// Public entry point: pure ports of Odoo 20 pos_sumup behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: SumUp provider selection, API request builders (pair reader,
// checkout status, pay, resolve transaction, refund, cancel), minor-amount
// conversion, pairing/uniqueness decisions, refund guards, notification URL
// payloads and webhook routing decisions. The HTTP transport, ORM writes,
// hash signing/verification, bus notifications, access-group checks and the
// OWL POS frontend are out of scope; docs/diff/pos_sumup.md maps every
// method.

export {
  SUMUP_API_URL,
  SUMUP_NOTIFICATION_ROUTE,
  SUMUP_HASH_SCOPE,
  SUMUP_BUS_CHANNEL,
  SUMUP_REQUEST_TIMEOUT_SECONDS,
  SUMUP_TOKEN_EXPIRATION_HOURS,
} from './lib/constants';

export { toMinorAmount, toRefundMinorAmount } from './lib/amount';

export type {
  SumupRequest,
  PairReaderInput,
  PairReaderPlan,
  TerminalConflictReason,
  TerminalConflict,
  ExistingTerminalOwner,
  PairingValues,
  SumupAccessInput,
} from './lib/sumup';
export {
  SUMUP_PROVIDER,
  SUMUP_PROVIDER_LABEL,
  SUMUP_MESSAGES,
  getTerminalProviderSelection,
  planPairReader,
  readPairedReaderId,
  formatPairingError,
  extractPairingErrorDetail,
  extractPayErrorDetail,
  checkTerminalIdConflict,
  formatTerminalConflict,
  applyPairedReader,
  resolveWritePairingInput,
  hasPairingCode,
  canAccessSumup,
} from './lib/sumup';

export type {
  WebhookBody,
  DecodedSumupToken,
  WebhookRouteDecision,
  WebhookPaymentMethod,
} from './lib/webhook';
export {
  extractWebhookPayload,
  readNotificationToken,
  routeWebhookNotification,
} from './lib/webhook';

export {
  buildCheckoutStatusRequest,
  buildResolveTransactionUrl,
  buildResolveTransactionRequest,
  readResolvedTransactionId,
  buildPayRequest,
  checkRefundGuard,
  buildRefundRequest,
  buildCancelRequest,
  buildNotificationUrl,
  buildNotificationTokenPayload,
} from './lib/sumup.requests';

export type { PayRequestInput, RefundGuardInput, RefundGuardResult } from './lib/sumup.requests';
