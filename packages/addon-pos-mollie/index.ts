// Public entry point: pure ports of Odoo 20 pos_mollie behavior for the
// Mollie POS terminal payment integration. Implementation lives in lib/ and is
// private (packages/README.md).
//
// Scope: Mollie POS payment/refund request payloads, webhook payload/signature
// metadata, webhook notification building, payment status decisions, refund
// original-payment matching, and small access/selection helpers. ORM models,
// HTTP calls to Mollie, controller routing, the OWL payment interface, bus
// wiring, and UI dialogs are not ported; docs/diff/pos_mollie.md maps every
// method to ported, gap or out of scope.

export {
  MOLLIE_DEFAULT_LOCALE,
  MOLLIE_PROVIDER_CODE,
  MOLLIE_SELF_ORDER_ACTIONS,
  MOLLIE_SIGNATURE_SCOPE,
  MOLLIE_SUPPORTED_LOCALES,
  MOLLIE_WEBHOOK_EXPIRATION_HOURS,
  MOLLIE_WEBHOOK_ROUTE,
} from './lib/constants';
export type { MollieSupportedLocale } from './lib/constants';

export {
  isMollieExpiredStatus,
  isMollieFailedStatus,
  isMolliePaidStatus,
  isMolliePaymentInitiated,
  isMolliePaymentSettled,
  isMollieRefundInitiated,
  isMollieTerminalFailureStatus,
  shouldTreatMollieCancelAsSuccess,
} from './lib/status';

export {
  MOLLIE_WEBHOOK_SIGNATURE,
  appendMollieSelfOrderActions,
  appendMollieTerminalProvider,
  buildMollieDescription,
  buildMolliePaymentRequest,
  buildMollieRefundRequest,
  buildMollieWebhookPayloadToSign,
  buildMollieWebhookUrl,
  canAccessMolliePayment,
  formatMollieAmount,
  hasMollieApiKey,
  resolveMollieLocale,
} from './lib/payment-request';
export type {
  MollieAmount,
  MollieCreatePaymentInput,
  MollieCreateRefundInput,
  MolliePaymentRequest,
  MollieRefundRequest,
  MollieWebhookPayloadToSign,
} from './lib/payment-request';

export { buildMollieWebhookNotification, canProcessMollieWebhook } from './lib/webhook';
export type {
  MolliePaymentDetails,
  MolliePaymentInfo,
  MollieWebhookNotification,
  MollieWebhookPayload,
} from './lib/webhook';

export {
  extractMollieErrorMessage,
  findMollieOriginalPaymentId,
  interpretMolliePaymentStatus,
} from './lib/refund';
export type {
  MollieLikeError,
  MolliePaymentCandidate,
  MollieRefundMatchInput,
  MollieStatusNotification,
  MollieStatusOutcome,
} from './lib/refund';
