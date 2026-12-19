// `payment.transaction` post-processing selection.
// Source: Odoo 20 addons/payment/models/payment_transaction.py:1291-1324
// (`_cron_post_process`).

/**
 * Select the transactions the post-processing cron retries.
 *
 * Odoo `_cron_post_process` (payment_transaction.py:1291-1324): transactions
 * that are not post-processed and whose last state change is at most one day
 * old; older ones are left for manual intervention. The clock is caller
 * supplied (Odoo uses `datetime.now()`, a naive server time compared with the
 * stored UTC values).
 */
export function selectTransactionsToPostProcess<
  T extends { readonly isPostProcessed: boolean; readonly lastStateChange: Date },
>(transactions: readonly T[], now: Date, retryLimitDays = 1): T[] {
  const retryLimitDate = now.getTime() - retryLimitDays * 24 * 60 * 60 * 1000;
  return transactions.filter(
    (transaction) =>
      !transaction.isPostProcessed && transaction.lastStateChange.getTime() >= retryLimitDate,
  );
}
