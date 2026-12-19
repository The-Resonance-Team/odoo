// `payment.transaction` log and status messages.
// Source: Odoo 20 addons/payment/models/payment_transaction.py:1468-1600
// (`_get_sent_message`, `_get_received_message`, `_get_status_message`).
//
// The reference is already formatted by the caller (Odoo passes an HTML
// link) and amounts are already formatted by the currency. The English
// source text is kept; translation is presentation.

import type { TransactionOperation, TransactionState } from './payment-types';

/** The provider message fields read by the status page. */
export interface ProviderMessages {
  readonly pendingMsg: string;
  readonly authMsg: string;
  readonly doneMsg: string;
  readonly cancelMsg: string;
}

/** Defaults of the provider message fields (payment_provider.py:186-212). */
export const PROVIDER_MESSAGE_DEFAULTS: ProviderMessages = {
  pendingMsg: 'Your payment has been processed but is waiting for approval.',
  authMsg: 'Your payment has been authorized.',
  doneMsg: 'Your payment has been processed.',
  cancelMsg: 'Your payment has been cancelled.',
};

/**
 * The message logged when a transaction is initiated.
 *
 * Odoo `_get_sent_message` (payment_transaction.py:1468-1493): online and
 * offline transactions are "initiated", refunds are "initiated" as refunds,
 * and validation transactions have no message.
 */
export function getSentMessage(options: {
  readonly operation: TransactionOperation | null;
  readonly reference: string;
  readonly formattedAmount: string;
}): string | null {
  const { operation, reference, formattedAmount } = options;
  if (
    operation === 'online_redirect' ||
    operation === 'online_direct' ||
    operation === 'online_token' ||
    operation === 'offline'
  ) {
    return `The transaction ${reference} of ${formattedAmount} has been initiated.`;
  }
  if (operation === 'refund') {
    return `The refund ${reference} of ${formattedAmount} has been initiated.`;
  }
  return null;
}

/**
 * The message logged when payment data has been processed.
 *
 * Odoo `_get_received_message` (payment_transaction.py:1495-1547): nothing
 * for validation transactions; otherwise the label is "refund" for refunds
 * and "transaction" for everything else, followed by the state wording. The
 * state message is appended for canceled and errored transactions.
 */
export function getReceivedMessage(options: {
  readonly operation: TransactionOperation | null;
  readonly state: TransactionState;
  readonly reference: string;
  readonly formattedAmount: string;
  readonly stateMessage?: string | null;
}): string | null {
  if (options.operation === 'validation') return null;
  const label = options.operation === 'refund' ? 'refund' : 'transaction';
  const start = `The ${label} ${options.reference} of ${options.formattedAmount}`;
  let message: string | null;
  switch (options.state) {
    case 'pending':
      message = `${start} is pending.`;
      break;
    case 'authorized':
      message = `${start} has been authorized.`;
      break;
    case 'done':
      message = `${start} has been confirmed.`;
      break;
    case 'cancel':
      message = `${start} has been canceled.`;
      break;
    case 'error':
      message = `${start} encountered an error.`;
      break;
    default:
      message = null;
  }
  if (
    message &&
    (options.state === 'cancel' || options.state === 'error') &&
    options.stateMessage
  ) {
    message += `<br/>${options.stateMessage}`;
  }
  return message;
}

/**
 * The message shown on the payment status page for the transaction state.
 *
 * Odoo `_get_status_message` (payment_transaction.py:1557-1600): validation
 * transactions have their own wording; others use the provider messages for
 * pending, authorized, done and cancel, and a generic error paragraph with
 * the state message. Unmapped states return undefined.
 */
export function getStatusMessage(options: {
  readonly operation: TransactionOperation | null;
  readonly state: TransactionState;
  readonly stateMessage: string;
  readonly providerMessages: ProviderMessages;
}): string | undefined {
  const { operation, state, stateMessage, providerMessages } = options;
  if (operation === 'validation') {
    const validationMessages: Partial<Record<TransactionState, string>> = {
      draft: '<p>Your payment method has not been saved yet.</p>',
      pending: '<p>Saving your payment method.</p>',
      done: '<p>Your payment method has been saved.</p>',
      cancel: '<p>The saving of your payment method has been canceled.</p>',
      error: `<p>An error occurred while saving your payment method.</p><p>${stateMessage}</p>`,
    };
    return validationMessages[state];
  }
  const statusMessages: Partial<Record<TransactionState, string>> = {
    draft: '<p>Your payment has not been processed yet.</p>',
    pending: providerMessages.pendingMsg,
    authorized: providerMessages.authMsg,
    done: providerMessages.doneMsg,
    cancel: providerMessages.cancelMsg,
    error: `<p>An error occurred during the processing of your payment.</p><p>${stateMessage}</p>`,
  };
  return statusMessages[state];
}
