// Pure parts of the DPO redirect controller.
// Source: odoo-old/addons/payment_dpo/controllers/main.py (pinned
// 67611077d3ee). The HTTP route, redirect, request env and logging stay with
// the caller.

/** The return route of the DPO redirect flow (`DPOController._return_url`, line 15). */
export const DPO_RETURN_URL = '/payment/dpo/return';

export interface DpoVerifyingTransaction {
  /** The transaction's stored DPO token, null when not set yet. */
  readonly providerReference: string | null;
  /** The provider's `dpo_company_token`. */
  readonly companyToken: string;
}

export interface DpoVerifyContext {
  readonly paymentData: Readonly<Record<string, string | null | undefined>>;
  /** The transaction found by reference, or null when none matched. */
  readonly transaction: DpoVerifyingTransaction | null;
}

export type DpoVerifyPlan =
  | { readonly action: 'ignore'; readonly reason: 'no-transaction' | 'token-mismatch' }
  | {
      readonly action: 'verify';
      readonly payload: string;
      readonly transactionToken: string | null;
    };

/**
 * The verifyToken request body (`_verify_and_process` payload, lines 47-54).
 * A missing token interpolates as "None", like the source f-string.
 */
export function buildVerifyTokenPayload(
  companyToken: string,
  transactionToken: string | null,
): string {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<API3G>',
    `<CompanyToken>${companyToken}</CompanyToken>`,
    '<Request>verifyToken</Request>',
    `<TransactionToken>${transactionToken ?? 'None'}</TransactionToken>`,
    '</API3G>',
  ].join('');
}

/**
 * The decision of `_verify_and_process` before the API call (lines 36-55):
 * stop without a transaction, stop on a mismatching token when one is stored,
 * otherwise verify with the stored company token. The search and the API call
 * are the caller's.
 */
export function planVerifyAndProcess(context: DpoVerifyContext): DpoVerifyPlan {
  const { paymentData, transaction } = context;
  if (transaction === null) {
    return { action: 'ignore', reason: 'no-transaction' };
  }
  const transactionToken = paymentData.TransactionToken ?? null;
  if (transaction.providerReference && transactionToken !== transaction.providerReference) {
    return { action: 'ignore', reason: 'token-mismatch' };
  }
  return {
    action: 'verify',
    payload: buildVerifyTokenPayload(transaction.companyToken, transactionToken),
    transactionToken,
  };
}

/**
 * Merge the verified API data into the payment data (`data.update(verified_data)`,
 * line 59): verified values win and keep the original key order. The record
 * call that follows is the caller's.
 */
export function mergeVerifiedData(
  paymentData: Readonly<Record<string, string>>,
  verifiedData: Readonly<Record<string, string>>,
): Record<string, string> {
  return { ...paymentData, ...verifiedData };
}
