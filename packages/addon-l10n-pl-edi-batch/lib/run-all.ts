// The per-company orchestration of every KSeF batch cron, ported from Odoo
// 20's l10n_pl_edi_batch/models/batch_download.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/batch_download.py
//   _run_for_all_companies (:250-291)
//
// The database transaction, the cron trigger and the progress commit stay
// with the caller: this module only decides which company run is kept,
// rolled back, or retried when.

export type CompanyRunOutcome =
  | { readonly kind: 'worked'; readonly remaining: number | null }
  | { readonly kind: 'rate-limited'; readonly retryAfter: number | null }
  | { readonly kind: 'error'; readonly message: string };

export interface RunForAllCompaniesInput {
  /** The companies matching the KSeF token domain, in search order. */
  readonly companyIds: readonly number[];
  readonly now: Date;
  readonly runCompany: (companyId: number) => CompanyRunOutcome;
}

export interface RunForAllCompaniesResult {
  /** Companies whose work is committed. */
  readonly committed: readonly number[];
  /** Companies whose work is rolled back (rate limit or KSeF error). */
  readonly rolledBack: readonly number[];
  /** The earliest moment a rate-limited cron runs again, or null. */
  readonly retryAt: Date | null;
  readonly retriggerCron: boolean;
  /** The progress committed once all companies ran, or null when none did work. */
  readonly progress: { readonly done: number; readonly remaining: number } | null;
}

/**
 * _run_for_all_companies (batch_download.py:250-291): commit each company that
 * ran, even when it reports no work left; roll back on a rate limit and retry
 * the cron at the earliest requested moment (60 seconds when KSeF gives no
 * delay); roll back on any other error and go on with the next company; count
 * one done company per non-null `remaining` and sum the work left.
 */
export function runForAllCompanies(input: RunForAllCompaniesInput): RunForAllCompaniesResult {
  const committed: number[] = [];
  const rolledBack: number[] = [];
  let retryAt: Date | null = null;
  let done = 0;
  let remaining = 0;

  for (const companyId of input.companyIds) {
    const outcome = input.runCompany(companyId);
    if (outcome.kind === 'worked') {
      committed.push(companyId);
      if (outcome.remaining !== null) {
        done += 1;
        remaining += outcome.remaining;
      }
    } else if (outcome.kind === 'rate-limited') {
      rolledBack.push(companyId);
      const currentRetryAt = new Date(input.now.getTime() + (outcome.retryAfter || 60) * 1000);
      retryAt = retryAt && retryAt.getTime() <= currentRetryAt.getTime() ? retryAt : currentRetryAt;
    } else {
      rolledBack.push(companyId);
    }
  }

  return {
    committed,
    rolledBack,
    retryAt,
    retriggerCron: retryAt !== null,
    progress: done ? { done, remaining } : null,
  };
}
