// Controller decisions for the return and webhook notifications.
//
// Source: odoo-old/addons/payment_iyzico/controllers/main.py (Odoo 20 @
// 67611077d3ee). HTTP requests, redirects and ORM calls stay in the caller;
// these helpers plan what the controller does with the received data.

import { paymentLocale } from './locale';

/** What a notification handler should do next. */
export type NotificationPlan =
  | {
      readonly action: 'process';
      /** The transaction reference to search. */
      readonly txRef: string;
      /** The Iyzico token used to fetch the transaction details. */
      readonly token: string;
    }
  | { readonly action: 'ignore'; readonly reason: 'missing-token' };

/** The truthy token of a notification, null when missing or empty. */
function notificationToken(data: Readonly<Record<string, unknown>>): string | null {
  const token = data.token;
  return typeof token === 'string' && token !== '' ? token : null;
}

/**
 * iyzico_return_from_payment: the tx_ref query parameter (default '') and the
 * posted token. Without a token Odoo logs a warning and only redirects.
 */
export function planRedirectNotification(
  data: Readonly<Record<string, unknown>>,
): NotificationPlan {
  const token = notificationToken(data);
  if (token === null) {
    return { action: 'ignore', reason: 'missing-token' };
  }
  const txRef = data.tx_ref;
  return { action: 'process', txRef: typeof txRef === 'string' ? txRef : '', token };
}

/**
 * iyzico_webhook: the JSON notification carries the token and the transaction
 * reference in paymentConversationId. Without a token Odoo acknowledges and
 * does nothing. Odoo indexes paymentConversationId (KeyError when absent);
 * this returns '' instead, which simply finds no transaction.
 */
export function planWebhookNotification(data: Readonly<Record<string, unknown>>): NotificationPlan {
  const token = notificationToken(data);
  if (token === null) {
    return { action: 'ignore', reason: 'missing-token' };
  }
  const conversationId = data.paymentConversationId;
  return {
    action: 'process',
    txRef: conversationId === undefined || conversationId === null ? '' : String(conversationId),
    token,
  };
}

/** The locale of the transaction detail request: 'tr' only for tr_TR. */
export function paymentDetailLocale(language: string): 'tr' | 'en' {
  return paymentLocale(language);
}

/** The body of the transaction detail request. */
export interface PaymentDetailPayload {
  readonly locale: 'tr' | 'en';
  readonly token: string;
}

/** The JSON body _verify_and_process sends to the detail endpoint. */
export function paymentDetailPayload(locale: 'tr' | 'en', token: string): PaymentDetailPayload {
  return { locale, token };
}

/**
 * _verify_and_process: the verified payment data is accepted only when its
 * basketId equals the transaction reference; Odoo raises Forbidden otherwise.
 * Python compares without coercion, so does this.
 */
export function isBasketReferenceVerified(basketId: unknown, reference: string): boolean {
  return basketId === reference;
}
