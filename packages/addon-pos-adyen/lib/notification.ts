// Odoo 20 source:
// - odoo-old/addons/pos_adyen/controllers/main.py
// - odoo-old/addons/pos_adyen/controllers/payment_adyen.py

import { ADYEN_NOTIFICATION_MESSAGE_CATEGORIES, ADYEN_PROTOCOL_VERSION } from './const';

export interface AdyenMessageHeader {
  readonly ProtocolVersion?: unknown;
  readonly MessageClass?: unknown;
  readonly MessageType?: unknown;
  readonly MessageCategory?: unknown;
  readonly POIID?: unknown;
  readonly SaleID?: unknown;
  readonly ServiceID?: unknown;
}

/**
 * Validate the Adyen notification message header.
 * Source: controllers/main.py notification()
 */
export function isValidAdyenNotificationHeader(header: unknown): header is AdyenMessageHeader & {
  readonly ProtocolVersion: string;
  readonly MessageClass: 'Service';
  readonly MessageType: 'Response';
  readonly MessageCategory: 'Payment' | 'Reversal';
  readonly POIID: string;
  readonly SaleID: string;
  readonly ServiceID: string;
} {
  if (typeof header !== 'object' || header === null) return false;
  const h = header as Record<string, unknown>;
  if (h.ProtocolVersion !== ADYEN_PROTOCOL_VERSION) return false;
  if (h.MessageClass !== 'Service') return false;
  if (h.MessageType !== 'Response') return false;
  if (h.MessageCategory !== 'Payment' && h.MessageCategory !== 'Reversal') return false;
  if (typeof h.POIID !== 'string' || !h.POIID) return false;
  if (typeof h.SaleID !== 'string') return false;
  if (typeof h.ServiceID !== 'string') return false;
  return true;
}

/** Response name in SaleToPOIResponse based on message category. */
export function responseNameForCategory(
  category: 'Payment' | 'Reversal',
): 'PaymentResponse' | 'ReversalResponse' {
  return category === 'Payment' ? 'PaymentResponse' : 'ReversalResponse';
}

export interface ParsedTransactionId {
  readonly orderUuid: string;
  readonly sessionId: number;
}

/**
 * Parse the Adyen TransactionID used by pos_adyen.
 * Source: _process_payment_response expects "<order_uuid>--<pos_session_id>" and
 * the session id part must be digits.
 */
export function parseAdyenTransactionId(transactionId: unknown): ParsedTransactionId | null {
  if (typeof transactionId !== 'string' || !transactionId) return null;
  const parts = transactionId.split('--');
  if (parts.length !== 2) return null;
  const [orderUuid, sessionPart] = parts;
  if (!orderUuid) return null;
  if (!/^\d+$/.test(sessionPart)) return null;
  const sessionId = Number(sessionPart);
  if (!Number.isSafeInteger(sessionId)) return null;
  return { orderUuid, sessionId };
}

/**
 * Whether a webhook event should be logged as a failed capture/authorisation adjustment.
 * Source: controllers/payment_adyen.py
 */
export function shouldLogAdyenWebhookFailure(input: {
  readonly eventCode?: unknown;
  readonly success?: unknown;
}): boolean {
  return (
    (input.eventCode === 'CAPTURE' || input.eventCode === 'AUTHORISATION_ADJUSTMENT') &&
    input.success !== 'true'
  );
}

export function isAcceptedNotificationMessageCategory(
  category: unknown,
): category is 'Payment' | 'Reversal' {
  return (ADYEN_NOTIFICATION_MESSAGE_CATEGORIES as readonly unknown[]).includes(category);
}
