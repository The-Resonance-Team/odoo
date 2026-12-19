// `payment.capture.wizard` pure behavior.
// Source: Odoo 20 addons/payment/wizards/payment_capture_wizard.py.

import { roundCurrency } from '@odoo/pkg-currency';

import type { FeatureSupportLevel, TransactionOperation, TransactionState } from './payment-types';

/** The selected transactions, with the provider/method fields the computes read. */
export interface CaptureTransaction {
  readonly id: number;
  readonly amount: number;
  readonly state: TransactionState;
  readonly operation: TransactionOperation | null;
  readonly providerSupportManualCapture: FeatureSupportLevel;
  readonly primaryPaymentMethodSupportManualCapture: FeatureSupportLevel;
  readonly childTransactionIds: readonly number[];
}

/** A child of one of the selected transactions. */
export interface CaptureChildTransaction {
  readonly id: number;
  readonly sourceTransactionId: number;
  readonly amount: number;
  readonly state: TransactionState;
  readonly operation: TransactionOperation | null;
}

/** `_compute_authorized_amount`: the sum of the selected transaction amounts. */
export function computeAuthorizedAmount(transactions: readonly CaptureTransaction[]): number {
  return transactions.reduce((total, transaction) => total + transaction.amount, 0);
}

/**
 * `_compute_captured_amount`: fully captured transactions (done, no child)
 * plus the done child transactions (partial captures).
 */
export function computeCapturedAmount(
  transactions: readonly CaptureTransaction[],
  children: readonly CaptureChildTransaction[],
): number {
  const fullCaptureTxs = transactions.filter(
    (transaction) => transaction.state === 'done' && transaction.childTransactionIds.length === 0,
  );
  const partialCaptureChildren = children.filter((child) => child.state === 'done');
  return [...fullCaptureTxs, ...partialCaptureChildren].reduce(
    (total, transaction) => total + transaction.amount,
    0,
  );
}

/** `_compute_voided_amount`: the canceled child transactions. */
export function computeVoidedAmount(children: readonly CaptureChildTransaction[]): number {
  return children
    .filter((child) => child.state === 'cancel')
    .reduce((total, child) => total + child.amount, 0);
}

/** `_compute_available_amount`: authorized minus captured and voided. */
export function computeAvailableAmount(
  authorizedAmount: number,
  capturedAmount: number,
  voidedAmount: number,
): number {
  return authorizedAmount - capturedAmount - voidedAmount;
}

/** `_compute_amount_to_capture`: defaults to the available amount. */
export function computeAmountToCapture(availableAmount: number): number {
  return availableAmount;
}

/** `_compute_is_amount_to_capture_valid`: strictly positive and bounded. */
export function isAmountToCaptureValid(amountToCapture: number, availableAmount: number): boolean {
  return amountToCapture > 0 && amountToCapture <= availableAmount;
}

/**
 * `_compute_support_partial_capture`: every selected transaction's provider
 * and primary payment method support partial capture. The empty set passes
 * (`all([])` is true in Python).
 */
export function computeSupportPartialCapture(transactions: readonly CaptureTransaction[]): boolean {
  return transactions.every(
    (transaction) =>
      transaction.providerSupportManualCapture === 'partial' &&
      transaction.primaryPaymentMethodSupportManualCapture === 'partial',
  );
}

/** `_compute_has_draft_children`: any child transaction still in draft. */
export function computeHasDraftChildren(children: readonly CaptureChildTransaction[]): boolean {
  return children.some((child) => child.state === 'draft');
}

/**
 * `_compute_has_remaining_amount`: whether a part of the available amount
 * stays after the capture. The caller resets `voidRemainingAmount` when this
 * is false, as the compute does.
 */
export function computeHasRemainingAmount(
  amountToCapture: number,
  availableAmount: number,
): boolean {
  return amountToCapture < availableAmount;
}

/**
 * `_check_amount_to_capture_within_boundaries`: the first error message, or
 * null when the amount is valid and either full capture or partial capture is
 * supported.
 */
export function checkCaptureConstraints(options: {
  readonly amountToCapture: number;
  readonly availableAmount: number;
  readonly supportPartialCapture: boolean;
  readonly formattedAvailableAmount: string;
}): string | null {
  if (!isAmountToCaptureValid(options.amountToCapture, options.availableAmount)) {
    return `The amount to capture must be positive and cannot be superior to ${options.formattedAvailableAmount}.`;
  }
  if (
    options.supportPartialCapture === false &&
    options.amountToCapture !== options.availableAmount
  ) {
    return 'Some of the transactions you intend to capture can only be captured in full. Handle the transactions individually to capture a partial amount.';
  }
  return null;
}

/** One planned capture or void for a source transaction. */
export interface CapturePlanEntry {
  readonly transactionId: number;
  readonly captureAmount: number;
  readonly voidAmount: number;
}

/**
 * Plan the capture/void calls of `action_capture`
 * (payment_capture_wizard.py:140-168): walk the authorized transactions in
 * order, capture the smaller of the remaining source amount and the remaining
 * amount to capture, then void what is left when requested. Stops once the
 * amount to capture is exhausted and no void remains. The source remaining
 * amount is rounded at the currency rounding like the wizard's
 * `currency_id.round`.
 */
export function planCapture(options: {
  readonly transactions: readonly CaptureTransaction[];
  readonly children: readonly CaptureChildTransaction[];
  readonly amountToCapture: number;
  readonly voidRemainingAmount: boolean;
  readonly currencyRounding: number;
}): CapturePlanEntry[] {
  const plan: CapturePlanEntry[] = [];
  let remainingAmountToCapture = options.amountToCapture;
  for (const source of options.transactions) {
    if (source.state !== 'authorized') continue;
    const partialCaptureChildren = options.children.filter(
      (child) => child.sourceTransactionId === source.id && child.state === 'done',
    );
    let sourceRemainingAmount = roundCurrency(
      source.amount - partialCaptureChildren.reduce((total, child) => total + child.amount, 0),
      options.currencyRounding,
    );
    let captureAmount = 0;
    if (remainingAmountToCapture) {
      captureAmount = Math.min(sourceRemainingAmount, remainingAmountToCapture);
      remainingAmountToCapture -= captureAmount;
      sourceRemainingAmount -= captureAmount;
    }
    let voidAmount = 0;
    let shouldStop = false;
    if (sourceRemainingAmount && options.voidRemainingAmount) {
      voidAmount = sourceRemainingAmount;
    } else if (!remainingAmountToCapture && !options.voidRemainingAmount) {
      shouldStop = true;
    }
    if (captureAmount || voidAmount) {
      plan.push({ transactionId: source.id, captureAmount, voidAmount });
    }
    if (shouldStop) break;
  }
  return plan;
}
