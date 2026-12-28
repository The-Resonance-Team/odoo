// Odoo 20 source: addons/pos_glory_cash/static/src/glory_service.js
// (sendPaymentRequest status gate, _handlePaymentResponse, _sendXmlRequest)
// and addons/pos_glory_cash/static/src/app/models/pos_payment.js.

import { parseGloryResult } from './xml';
import { parseGloryCashElement, totalFromGloryCashElement } from './denominations';

export const PAYMENT_BLOCKED_STATUSES = [
  'DISCONNECTED',
  'BAD_CREDENTIALS',
  'ERROR',
  'WAITING_ERROR_RECOVERY',
  'WAITING_REPLENISHMENT',
  'COLLECTING',
  'WAITING_CASH_IN_REMOVE',
  'WAITING_CASH_OUT_REMOVE',
  'WAITING_INVENTORY',
] as const;

export const STATUS_CLEARS_ERROR = ['ERROR', 'WAITING_ERROR_RECOVERY'] as const;

export function isPaymentBlockedStatus(status: string): boolean {
  return (PAYMENT_BLOCKED_STATUSES as readonly string[]).includes(status);
}

export function isForceDoneAllowedForGlory(paymentProvider: string | null | undefined): boolean {
  if (paymentProvider === 'glory') {
    return false;
  }
  return true;
}

export type GloryTransactionInfo = {
  cashGiven: number;
  cashReturned: number;
  transactionId: string;
};

export type GloryPaymentResult = { status: string } | ({ status: string } & GloryTransactionInfo);

type CashElement = {
  getAttribute(name: string): string | null;
  getElementsByTagName(name: string): Array<{
    getAttribute(name: string): string | null;
    getElementsByTagName(name: string): Array<{ textContent: string }>;
  }>;
};

type PaymentResponseNode = {
  getAttribute(name: string): string | null;
  getElementsByTagName(name: string): Array<{
    textContent: string;
    getAttribute(name: string): string | null;
    getElementsByTagName(name: string): Array<{
      getAttribute(name: string): string | null;
      getElementsByTagName(name: string): Array<{ textContent: string }>;
      textContent: string;
    }>;
  }>;
};

/** Extract transaction cash amounts and id from a Glory payment response. */
export function parseTransactionInfo(paymentResponse: PaymentResponseNode): GloryTransactionInfo {
  const cashElements = Array.from(
    paymentResponse.getElementsByTagName('Cash'),
  ) as unknown as CashElement[];
  const cashGivenElement = cashElements.find(
    (cashElement) => cashElement.getAttribute('type') === '1',
  );
  const cashReturnedElement = cashElements.find(
    (cashElement) => cashElement.getAttribute('type') === '2',
  );
  const cashGiven = cashGivenElement ? totalFromGloryCashElement(cashGivenElement) : 0;
  const cashReturned = cashReturnedElement ? totalFromGloryCashElement(cashReturnedElement) : 0;
  const transactionId = paymentResponse.getElementsByTagName('TransactionId')[0].textContent;
  return { cashGiven, cashReturned, transactionId };
}

/**
 * Decide whether an XML request should be retried after session refresh.
 * Odoo retries once on SESSION_TIMEOUT or INVALID_SESSION.
 */
export function shouldRetryXmlRequest(statusCode: string, secondAttempt: boolean): boolean {
  return !secondAttempt && (statusCode === 'SESSION_TIMEOUT' || statusCode === 'INVALID_SESSION');
}

export { parseGloryResult };
