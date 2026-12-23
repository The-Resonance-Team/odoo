/**
 * Invoice send loop of the e-invoo direct bridge.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo_bridge/models/account_move.py:103-139`.
 */
import type { EInvooRequestError } from './errors';
import { missingTokenErrorDocument } from './pre-errors';

/** What the send loop does for one company. */
export type CompanySendPlan =
  | { kind: 'error-documents'; errorDocument: { error: string } }
  | { kind: 'send' };

/**
 * Decide whether a company's invoices are sent.
 *
 * Odoo 20 `account_move.py:106-112`: without a Methodoos API token each
 * invoice gets an error document and the company is skipped; with a token
 * the invoices are processed one by one.
 */
export function companySendPlan(hasApiToken: boolean): CompanySendPlan {
  return hasApiToken
    ? { kind: 'send' }
    : { kind: 'error-documents', errorDocument: missingTokenErrorDocument() };
}

/** Result of the submission and `send_invoice` call for one invoice. */
export type InvoiceSendOutcome =
  | { kind: 'no-submission' }
  | { kind: 'issued'; result: unknown }
  | { kind: 'authentication-error'; message: string }
  | { kind: 'request-error'; message: string };

/** What the send loop does with the pending document. */
export type InvoiceSendDecision =
  | { action: 'skip' }
  | { action: 'handle-result'; result: unknown }
  | {
      action: 'write-document';
      values: { state: 'invoice_error'; message: string } | { message: string };
    };

/**
 * Map a send outcome to the document action.
 *
 * Odoo 20 `account_move.py:114-136`: no submission skips the invoice; an
 * `EInvooAuthenticationError` writes `invoice_error` with its message; any
 * other `EInvooRequestError` only sets the document message; a result goes to
 * the parent `_l10n_gr_edi_handle_invoice_proxy_result`.
 */
export function invoiceSendDecision(outcome: InvoiceSendOutcome): InvoiceSendDecision {
  switch (outcome.kind) {
    case 'no-submission':
      return { action: 'skip' };
    case 'issued':
      return { action: 'handle-result', result: outcome.result };
    case 'authentication-error':
      return {
        action: 'write-document',
        values: { state: 'invoice_error', message: outcome.message },
      };
    case 'request-error':
      return { action: 'write-document', values: { message: outcome.message } };
  }
}

/**
 * Turn a caught bridge error into the send outcome.
 *
 * Odoo 20 `account_move.py:128-134`: the authentication subclass is caught
 * first and writes the document state, the request parent is caught next.
 */
export function invoiceSendErrorOutcome(error: EInvooRequestError): InvoiceSendOutcome {
  return error.kind === 'authentication'
    ? { kind: 'authentication-error', message: error.message }
    : { kind: 'request-error', message: error.message };
}
