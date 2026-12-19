// `payment.transaction` child transaction values.
// Source: Odoo 20 addons/payment/models/payment_transaction.py:873-910
// (`_create_child_transaction`) and the capture/void/refund amount
// resolution at :753-890.

import type { TransactionOperation } from './payment-types';
import { computeReference } from './reference';

/** The source fields copied to a child transaction. */
export interface SourceTransactionValues {
  readonly id: number;
  readonly reference: string;
  readonly providerId: number;
  readonly providerCode: string;
  readonly paymentMethodId: number;
  readonly currencyId: number;
  readonly tokenId: number | null;
  readonly partnerId: number;
  readonly operation: TransactionOperation | null;
}

export interface ChildTransactionValues {
  readonly providerId: number;
  readonly paymentMethodId: number;
  readonly reference: string;
  readonly amount: number;
  readonly currencyId: number;
  readonly tokenId: number | null;
  readonly operation: TransactionOperation | null;
  readonly sourceTransactionId: number;
  readonly partnerId: number;
}

/**
 * Resolve an optional requested amount against the source amount.
 *
 * Odoo uses `amount_to_capture or self.amount` (payment_transaction.py:756-778,
 * :819, :862): a falsy requested amount falls back to the source amount.
 */
export function resolveOperationAmount(
  requestedAmount: number | null | undefined,
  sourceAmount: number,
): number {
  return requestedAmount || sourceAmount;
}

/**
 * Build the values of a capture, void or refund child transaction.
 *
 * Odoo `_create_child_transaction` (payment_transaction.py:873-910): the
 * reference is prefixed with `R-` for refunds and `P-` for partial captures
 * or voids, refund amounts are negated, refunds get the `refund` operation
 * and other children keep the source operation, and the source, token,
 * partner, provider, method and currency are copied. The amount is the
 * resolved strictly positive amount (see `resolveOperationAmount`).
 */
export function buildChildTransactionValues(
  source: SourceTransactionValues,
  amount: number,
  options: {
    readonly isRefund?: boolean;
    readonly existingReferences: readonly string[];
    readonly now: Date;
  },
): ChildTransactionValues {
  const isRefund = options.isRefund ?? false;
  const referencePrefix = isRefund ? `R-${source.reference}` : `P-${source.reference}`;
  return {
    providerId: source.providerId,
    paymentMethodId: source.paymentMethodId,
    reference: computeReference({
      prefix: referencePrefix,
      existingReferences: options.existingReferences,
      now: options.now,
    }),
    amount: isRefund ? -amount : amount,
    currencyId: source.currencyId,
    tokenId: source.tokenId,
    operation: isRefund ? 'refund' : source.operation,
    sourceTransactionId: source.id,
    partnerId: source.partnerId,
  };
}
