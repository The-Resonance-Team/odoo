// Public entry point: pure ports of Odoo 20 pos_glory_cash behavior.
// Implementation lives in lib/ and is private (packages/README.md).
//
// Scope: Glory cash-machine protocol constants and request definitions,
// XML wire-format helpers (header, serialize, parse, result and verification
// decisions), denomination/inventory parsing and totals, websocket endpoint
// selection, payment amount conversion, payment-method schema decisions and
// the force-done gate. The OWL frontend (PaymentGlory, dialogs, admin
// buttons), the GloryService websocket/session orchestration, the ORM model
// extension, views, assets, i18n and neutralization SQL are not ported;
// docs/diff/pos_glory_cash.md maps every method to ported, out of scope or
// unknown.

export type { GloryRequestInfo, GloryXmlElement } from './lib/types';

export {
  CONNECT_TIMEOUT_MS,
  GLORY_CURRENCY_STATUS,
  GLORY_RESULT,
  GLORY_STATUS,
  GLORY_STATUS_STRING,
  WEBSOCKET_REQUESTS,
  WEBSOCKET_URL,
  XML_REQUESTS,
} from './lib/constants';

export type { GloryXmlNode } from './lib/xml';
export {
  makeGloryHeader,
  parseGloryResult,
  parseGloryXml,
  parseVerificationInfo,
  serializeGloryXml,
} from './lib/xml';

export type { GloryDenomination, GloryDenominationStatus } from './lib/denominations';
export { parseGloryCashElement, totalFromGloryCashElement } from './lib/denominations';

export {
  buildGloryWebsocketEndpoint,
  gloryAmountToPosAmount,
  posAmountToGloryCents,
} from './lib/connection';

export type { GloryPaymentResult, GloryTransactionInfo } from './lib/payment';
export {
  PAYMENT_BLOCKED_STATUSES,
  STATUS_CLEARS_ERROR,
  isForceDoneAllowedForGlory,
  isPaymentBlockedStatus,
  parseTransactionInfo,
  shouldRetryXmlRequest,
} from './lib/payment';

export {
  GLORY_PAYMENT_FIELDS,
  GLORY_PAYMENT_PROVIDER,
  getGloryCashMachineSelection,
} from './lib/payment-method';
