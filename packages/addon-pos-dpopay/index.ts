// Public entry point: pure ports of Odoo 20 pos_dpopay behavior for DPO Pay
// POS terminal payments. Covers payment-method config/URL/header/transaction
// type decisions, request payload enrichment, token/error/response
// interpretation, and the pure frontend payment-interface decisions (amount,
// source id, status/result mapping). Implementation lives in lib/ and is
// private (packages/README.md). ORM models, HTTP calls, the OWL frontend
// components, views, assets and i18n are not ported; docs/diff/pos_dpopay.md
// maps every method to ported, gap or out of scope.

export type {
  DpopayEndpoint,
  DpopayMethodConfig,
  DpopayPaymentMode,
  DpopayPaymentStatusDecision,
  DpopayResponse,
  DpopayTransactionResultUpdate,
} from './lib/types';

export type { DpopayPaymentField, DpopayPaymentMethodField } from './lib/fields';

export {
  DPOPAY_PAYMENT_FIELDS,
  DPOPAY_PAYMENT_METHOD_FIELDS,
} from './lib/fields';

export {
  DPOPAY_CANCEL_TIMEOUT_MS,
  DPOPAY_DEFAULT_TIMEOUT_SECONDS,
  DPOPAY_PAYMENT_MODES,
  DPOPAY_POLLING_MS,
  DPOPAY_PROVIDER,
  DPOPAY_RESULT_DELAY_MS,
  DPOPAY_TERMINAL_IDLE_DISPLAY_TEXT,
  buildDpopayHeaders,
  buildDpopayPaymentUrl,
  buildDpopayRequestPayload,
  buildDpopayTokenUrl,
  extractDpopayErrorMessage,
  getDpopayBaseUrl,
  getDpopayErrorCode,
  getDpopayTransactionType,
  isValidDpopayEndpoint,
  resolveDpopayAccessToken,
  shouldRefreshDpopayToken,
} from './lib/payment-method';

export {
  buildDpopaySourceId,
  buildDpopayTransactionResultUpdate,
  formatDpopayPaymentDate,
  interpretDpopayPaymentStatus,
  interpretDpopayRecoveryResult,
  interpretDpopayRecoveryStatus,
  isDpopayCancelAccepted,
  isDpopayTerminalIdle,
  isDpopayTransactionAmountValid,
  shouldPollDpopayStatus,
  toDpopayAlphanumeric,
  toDpopaySmallestUnitAmount,
} from './lib/payment-interface';
