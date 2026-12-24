// Pure port of Odoo 20 pos_online_payment/models/pos_payment.py.
// Recordsets, the ORM constraint dispatch and the `super()` calls stay with
// the caller; these functions decide and validate on plain values.

import { PosOnlinePaymentError } from './errors';

export const ONLINE_PAYMENT_WITHOUT_ACCOUNTING_PAYMENT =
  'Cannot create a POS online payment without an accounting payment.';
export const NON_ONLINE_PAYMENT_WITH_ONLINE_ACCOUNTING_PAYMENT =
  'Cannot create a POS payment with a not online payment method and an online accounting payment.';
export const ONLINE_PAYMENT_ESSENTIAL_DATA = 'Cannot edit a POS online payment essential data.';

/** Fields whose write is refused on an online payment (`pos_payment.py:46`). */
export const ONLINE_PAYMENT_ESSENTIAL_FIELDS = [
  'amount',
  'payment_date',
  'payment_method_id',
  'online_account_payment_id',
  'pos_order_id',
] as const;

export interface PosPaymentCreateValues {
  payment_method_id: number;
  online_account_payment_id?: number | null;
}

export interface PosPaymentCreateContext {
  /** Ids of `pos.payment.method` records whose type is 'online'. */
  onlinePaymentMethodIds: Iterable<number>;
  /** Ids of the `account.payment` records that exist. */
  accountPaymentIds: Iterable<number>;
}

/**
 * The body of `PosPayment.create` (`pos_payment.py:16-42`). Values are
 * grouped by payment method: an online method needs an accounting payment on
 * every line, a non-online method may not carry one, and every referenced
 * accounting payment must exist. Throws the UserError message; the actual
 * `super().create` stays with the caller.
 */
export function validatePosPaymentCreation(
  valuesList: readonly PosPaymentCreateValues[],
  context: PosPaymentCreateContext,
): void {
  const onlinePaymentMethodIds = new Set(context.onlinePaymentMethodIds);
  const accountPaymentIds = new Set(context.accountPaymentIds);
  const accountPaymentsByMethod = new Map<number, Set<number | null>>();
  for (const values of valuesList) {
    const methodId = values.payment_method_id;
    let accountPayments = accountPaymentsByMethod.get(methodId);
    if (!accountPayments) {
      accountPayments = new Set();
      accountPaymentsByMethod.set(methodId, accountPayments);
    }
    // `vals.get(...) or None`: a false id is no accounting payment.
    accountPayments.add(values.online_account_payment_id || null);
  }

  const accountPaymentsToCheck = new Set<number>();
  for (const [methodId, accountPayments] of accountPaymentsByMethod) {
    if (onlinePaymentMethodIds.has(methodId)) {
      if (accountPayments.has(null)) {
        throw new PosOnlinePaymentError('user', ONLINE_PAYMENT_WITHOUT_ACCOUNTING_PAYMENT);
      }
      for (const id of accountPayments) {
        if (id !== null) accountPaymentsToCheck.add(id);
      }
    } else if ([...accountPayments].some((id) => id)) {
      throw new PosOnlinePaymentError('user', NON_ONLINE_PAYMENT_WITH_ONLINE_ACCOUNTING_PAYMENT);
    }
  }

  if (accountPaymentsToCheck.size > 0) {
    let existing = 0;
    for (const id of accountPaymentsToCheck) {
      if (accountPaymentIds.has(id)) existing += 1;
    }
    if (existing !== accountPaymentsToCheck.size) {
      throw new PosOnlinePaymentError('user', ONLINE_PAYMENT_WITHOUT_ACCOUNTING_PAYMENT);
    }
  }
}

export interface PosPaymentWriteTarget {
  online_account_payment_id?: number | null;
  payment_method_type?: string | null;
}

/**
 * The guard of `PosPayment.write` (`pos_payment.py:44-47`): touching an
 * essential field of an online payment raises. Any of the keys, present even
 * with a false value, counts as touching it.
 */
export function validatePosPaymentWrite(
  values: Readonly<Record<string, unknown>>,
  payments: readonly PosPaymentWriteTarget[],
): void {
  const touchesEssentialData = ONLINE_PAYMENT_ESSENTIAL_FIELDS.some((field) => field in values);
  if (!touchesEssentialData) return;
  const hasOnlinePayment = payments.some(
    (payment) => payment.online_account_payment_id || payment.payment_method_type === 'online',
  );
  if (hasOnlinePayment) {
    throw new PosOnlinePaymentError('user', ONLINE_PAYMENT_ESSENTIAL_DATA);
  }
}

export interface PosPaymentMethodIdCheckInput {
  payment_method_id: number;
  payment_method_type?: string | null;
  pos_order_online_payment_method_id?: number | null;
}

export interface PosPaymentMethodIdCheckPlan {
  /** Online payments: Odoo skips the base check for them. */
  onlinePayments: PosPaymentMethodIdCheckInput[];
  /** Everything else: the caller runs the base constraint on these. */
  otherPayments: PosPaymentMethodIdCheckInput[];
  /** Odoo logs a warning instead of raising for these. */
  hasUnexpectedOnlinePaymentMethod: boolean;
}

/**
 * The decision in `_check_payment_method_id` (`pos_payment.py:49-56`):
 * split online payments from the rest and flag an online payment whose
 * method is not the order's current online method (allowed, with a warning,
 * because account_payment and payment still save it).
 */
export function planPosPaymentMethodIdCheck(
  payments: readonly PosPaymentMethodIdCheckInput[],
): PosPaymentMethodIdCheckPlan {
  const onlinePayments: PosPaymentMethodIdCheckInput[] = [];
  const otherPayments: PosPaymentMethodIdCheckInput[] = [];
  let hasUnexpectedOnlinePaymentMethod = false;
  for (const payment of payments) {
    if (payment.payment_method_type === 'online') {
      onlinePayments.push(payment);
      if (payment.payment_method_id !== payment.pos_order_online_payment_method_id) {
        hasUnexpectedOnlinePaymentMethod = true;
      }
    } else {
      otherPayments.push(payment);
    }
  }
  return { onlinePayments, otherPayments, hasUnexpectedOnlinePaymentMethod };
}
