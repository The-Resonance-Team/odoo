// Transaction verification and callback decisions ported from Odoo 20
// pos_viva_com (odoo-old/addons/pos_viva_com, pinned ref 67611077d3ee).

export type VivaComTransactionRecord = {
  StatusId?: string | null;
  MerchantTrns?: string | null;
  Amount?: number | null;
  CurrencyCode?: string | number | null;
};

export type VivaComVerifyInput = {
  transactionId: string | null | undefined;
  transactions: readonly VivaComTransactionRecord[];
  expectedSessionId: string | null | undefined;
  expectedAmount: number;
  expectedCurrencyIsoNumeric: string | number;
  // Odoo uses currency.compare_amounts(captured, expected) >= 0. Return a
  // negative/0/positive number like compare; >= 0 means captured is enough.
  compareAmounts: (captured: number, expected: number) => number;
};

export type VivaComTransactionStatus =
  | { status: 'not final' }
  | { status: 'valid' }
  | { status: 'mismatch'; amount: number | null; currency: string | number | null };

function merchantSessionId(merchantTrns: string | null | undefined): string {
  return (merchantTrns ?? '').split('/')[0] ?? '';
}

// Odoo 20: pos.payment._viva_com_verify_transactions
export function verifyVivaComTransactions(input: VivaComVerifyInput): VivaComTransactionStatus[] {
  if (!input.transactionId) {
    return [];
  }
  const results: VivaComTransactionStatus[] = [];
  for (const transaction of input.transactions) {
    if (transaction.StatusId !== 'F') {
      results.push({ status: 'not final' });
      continue;
    }

    const sessionId = merchantSessionId(transaction.MerchantTrns);
    const sessionMatches =
      !input.expectedSessionId ||
      sessionId === input.expectedSessionId ||
      (input.expectedAmount < 0 && !sessionId);
    // A tip added on the terminal can make the captured amount larger.
    const amountMatches = input.compareAmounts(transaction.Amount ?? 0, input.expectedAmount) >= 0;
    const currencyMatches =
      String(input.expectedCurrencyIsoNumeric) === String(transaction.CurrencyCode ?? '');

    if (!sessionMatches) {
      results.push({ status: 'mismatch', currency: null, amount: null });
      continue;
    }
    if (!currencyMatches) {
      results.push({
        status: 'mismatch',
        currency: transaction.CurrencyCode ?? null,
        amount: null,
      });
      continue;
    }
    if (!amountMatches) {
      results.push({ status: 'mismatch', currency: null, amount: transaction.Amount ?? null });
      continue;
    }
    results.push({ status: 'valid' });
  }
  return results;
}

export function hasValidVivaComTransaction(statuses: readonly VivaComTransactionStatus[]): boolean {
  return statuses.some((status) => status.status === 'valid');
}

export function findVivaComMismatch(
  statuses: readonly VivaComTransactionStatus[],
): Extract<VivaComTransactionStatus, { status: 'mismatch' }> | null {
  return (
    statuses.find(
      (status): status is Extract<VivaComTransactionStatus, { status: 'mismatch' }> =>
        status.status === 'mismatch',
    ) ?? null
  );
}

export type VivaComMismatchNotification = {
  currency_ask?: string;
  currency_paid?: string | number;
  amount_ask?: number;
  amount_paid?: number | null;
};

// Odoo 20 shapes mismatch notifications in pos.payment.method._retrieve_session_id,
// viva_com_get_payment_status, and the controller payment callback.
export function buildVivaComMismatchNotification(input: {
  mismatch: Extract<VivaComTransactionStatus, { status: 'mismatch' }>;
  askedCurrencyName: string;
  paidCurrencyName: string | number | null | undefined;
  askedAmount: number;
}): VivaComMismatchNotification {
  if (input.mismatch.currency !== null) {
    return {
      currency_ask: input.askedCurrencyName,
      currency_paid: input.paidCurrencyName ?? input.mismatch.currency,
    };
  }
  if (input.mismatch.amount !== null) {
    return {
      amount_ask: input.askedAmount,
      amount_paid: input.mismatch.amount,
    };
  }
  return {};
}

export type VivaComCallbackOutcome =
  | { kind: 'valid' }
  | { kind: 'mismatch'; notification: VivaComMismatchNotification }
  | { kind: 'unverified-success' }
  | { kind: 'error' };

// Odoo 20: PosVivaComController.viva_payment_callback decision tree.
export function decideVivaComCallbackOutcome(input: {
  result: string | null | undefined;
  statuses: readonly VivaComTransactionStatus[];
  askedCurrencyName: string;
  paidCurrencyName: string | number | null | undefined;
  askedAmount: number;
}): VivaComCallbackOutcome {
  const mismatch = findVivaComMismatch(input.statuses);
  if (hasValidVivaComTransaction(input.statuses)) {
    return { kind: 'valid' };
  }
  if (mismatch) {
    return {
      kind: 'mismatch',
      notification: buildVivaComMismatchNotification({
        mismatch,
        askedCurrencyName: input.askedCurrencyName,
        paidCurrencyName: input.paidCurrencyName,
        askedAmount: input.askedAmount,
      }),
    };
  }
  if (input.result === 'success') {
    // A success we can't confirm with Viva.com is ignored by the callback and
    // left for backend polling to recheck.
    return { kind: 'unverified-success' };
  }
  return { kind: 'error' };
}
