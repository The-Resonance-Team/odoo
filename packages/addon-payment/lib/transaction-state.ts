// `payment.transaction` state machine.
// Source: Odoo 20 addons/payment/models/payment_transaction.py:1123-1289
// (`_set_pending`, `_set_authorized`, `_set_done`, `_set_canceled`,
// `_set_error`, `_update_state`, `_update_source_transaction_state`) and the
// state constraints at :228-267.

import { floatRound } from '@odoo/pkg-currency/float-round';

import type { FeatureSupportLevel, TransactionOperation, TransactionState } from './payment-types';

/** The source states each state setter accepts, by target state. */
export const ALLOWED_SOURCE_STATES: Readonly<
  Record<'pending' | 'authorized' | 'done' | 'cancel' | 'error', readonly TransactionState[]>
> = {
  pending: ['draft'],
  authorized: ['draft', 'pending'],
  done: ['draft', 'pending', 'authorized', 'error'],
  cancel: ['draft', 'pending', 'authorized'],
  error: ['draft', 'pending', 'authorized'],
};

export interface StateClassification<T> {
  /** Transactions whose state is an allowed source state. */
  readonly toProcess: T[];
  /** Transactions already in the target state. */
  readonly alreadyProcessed: T[];
  /** Transactions in any other state; Odoo refuses the update. */
  readonly wrongState: T[];
}

/**
 * Classify transactions by their state before an update.
 *
 * Odoo `_update_state.classify_by_state`
 * (payment_transaction.py:1210-1267): allowed source states first, target
 * state second, everything else is in the wrong state. A state that is both
 * allowed and the target is classified in both sets, as in Odoo.
 */
export function classifyByState<T extends { readonly state: TransactionState }>(
  transactions: readonly T[],
  allowedStates: readonly TransactionState[],
  targetState: TransactionState,
): StateClassification<T> {
  const toProcess = transactions.filter((transaction) => allowedStates.includes(transaction.state));
  const alreadyProcessed = transactions.filter((transaction) => transaction.state === targetState);
  const wrongState = transactions.filter(
    (transaction) => !toProcess.includes(transaction) && !alreadyProcessed.includes(transaction),
  );
  return { toProcess, alreadyProcessed, wrongState };
}

/** Whether a transaction can move to the target state. */
export function canUpdateState(
  currentState: TransactionState,
  allowedStates: readonly TransactionState[],
  targetState: TransactionState,
): boolean {
  return allowedStates.includes(currentState) || currentState === targetState;
}

/** The field values Odoo writes on a successful state update. */
export interface StateUpdate {
  readonly state: TransactionState;
  readonly stateMessage: string | null;
  readonly lastStateChange: Date;
  readonly isPostProcessed: false;
}

/**
 * Build the values written by `_update_state`
 * (payment_transaction.py:1262-1267): the target state and message, the
 * change date, and a reset post-processing flag.
 */
export function buildStateUpdate(
  targetState: TransactionState,
  stateMessage: string | null,
  now: Date,
): StateUpdate {
  return {
    state: targetState,
    stateMessage,
    lastStateChange: now,
    isPostProcessed: false,
  };
}

/** `_check_state_authorized_supported` (payment_transaction.py:216-229). */
export function findAuthorizedStateUnsupported(
  transactions: readonly {
    readonly state: TransactionState;
    readonly providerSupportManualCapture: FeatureSupportLevel | null;
    readonly providerName: string;
  }[],
): string[] {
  const names = new Set<string>();
  for (const transaction of transactions) {
    if (transaction.state === 'authorized' && !transaction.providerSupportManualCapture) {
      names.add(transaction.providerName);
    }
  }
  return [...names];
}

/** `_check_token_is_active` (payment_transaction.py:231-238). */
export function isTokenAllowed(token: { readonly active: boolean } | null): boolean {
  return !token || token.active;
}

export interface SourceStateUpdate {
  readonly targetState: 'done' | 'cancel';
  readonly processedAmount: number;
}

/**
 * Decide the source transaction state after a child transaction settles.
 *
 * Odoo `_update_source_transaction_state`
 * (payment_transaction.py:1269-1289): siblings are the children in a final
 * state (`done` or `cancel`) with the same operation; their amounts are
 * summed and rounded at the currency's decimal places (Python `round` is
 * half-to-even, mirrored by floatRound HALF-EVEN); when the sum equals the
 * source amount the source becomes `cancel` if every sibling was voided and
 * `done` otherwise. Returns null when the source amount is not fully
 * processed.
 */
export function computeSourceTransactionState(options: {
  readonly sourceAmount: number;
  readonly currencyDecimalPlaces: number;
  readonly childOperation: TransactionOperation | null;
  readonly siblings: readonly {
    readonly state: TransactionState;
    readonly operation: TransactionOperation | null;
    readonly amount: number;
  }[];
}): SourceStateUpdate | null {
  const siblings = options.siblings.filter(
    (sibling) =>
      (sibling.state === 'done' || sibling.state === 'cancel') &&
      sibling.operation === options.childOperation,
  );
  const processedAmount = floatRound(
    siblings.reduce((total, sibling) => total + sibling.amount, 0),
    {
      precisionDigits: options.currencyDecimalPlaces,
      roundingMethod: 'HALF-EVEN',
    },
  );
  if (options.sourceAmount !== processedAmount) return null;
  const fullyVoided = siblings.every((sibling) => sibling.state === 'cancel');
  return { targetState: fullyVoided ? 'cancel' : 'done', processedAmount };
}
