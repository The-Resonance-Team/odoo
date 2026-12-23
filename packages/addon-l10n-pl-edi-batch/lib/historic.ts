// The "request past bills" window walk of the KSeF batch download, ported
// from Odoo 20's l10n_pl_edi_batch/models/batch_download.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/batch_download.py
//   _cron_request_historic (:346-383), request_historic (:354-371)
//
// The ORM searches, the batch creation, the company date write and the cron
// trigger stay with the caller.

import { KSEF_FIRST_DAY, KSEF_WINDOW, MAX_RETRIES } from './constants';
import { addDays, ksefMidnight } from './dates';
import { batchError, isInProgress } from './state';
import type { BatchSnapshot } from './types';

/** The latest historic batch: Odoo's order='create_date desc, id desc'. */
export function lastHistoricBatch(batches: readonly BatchSnapshot[]): BatchSnapshot | null {
  const historic = batches.filter((batch) => batch.kind === 'historic');
  return (
    [...historic].sort(
      (left, right) => right.createDate.getTime() - left.createDate.getTime() || right.id - left.id,
    )[0] ?? null
  );
}

/**
 * The company ids of the historic batches in progress, in batch order
 * (batch_download.py:349-353, `.mapped("company_id.id")` keeps duplicates).
 */
export function pendingHistoricCompanyIds(batches: readonly BatchSnapshot[]): number[] {
  return batches
    .filter((batch) => batch.kind === 'historic' && isInProgress(batch.state))
    .map((batch) => batch.companyId)
    .filter((companyId): companyId is number => companyId !== undefined);
}

export interface HistoricWindowInput {
  /** The company's last historic batch, or null. */
  readonly lastBatch: BatchSnapshot | null;
  /** Batches of the company with the same date_from and date_to as the last one. */
  readonly sameWindowCount: number;
  /** res.company.l10n_pl_edi_batch_historic_date. */
  readonly historicDate: Date;
}

export type HistoricWindowDecision =
  | { readonly kind: 'retry-window'; readonly dateFrom: Date; readonly dateTo: Date }
  | {
      readonly kind: 'next-window';
      readonly dateFrom: Date;
      readonly dateTo: Date;
      /** The new res.company.l10n_pl_edi_batch_historic_date. */
      readonly nextHistoricDate: Date;
      /** The failed attempts of the window given up, when it had some. */
      readonly failedAttempts: number | null;
      readonly failedWindow: {
        readonly dateFrom: Date;
        readonly dateTo: Date;
        readonly error: string | null;
      } | null;
    }
  | { readonly kind: 'idle' };

/**
 * request_historic (batch_download.py:354-371): a failed last window is
 * requested again until MAX_RETRIES attempts; then (or with no failure) the
 * next 7-day window is requested, going back to KSEF_FIRST_DAY, and the
 * company's historic date moves to its start. Without anything left, nothing
 * is requested.
 */
export function historicWindowDecision(input: HistoricWindowInput): HistoricWindowDecision {
  const { lastBatch, sameWindowCount, historicDate } = input;
  const attempts = lastBatch && lastBatch.state === 'failed' ? sameWindowCount : 0;

  if (attempts && attempts < MAX_RETRIES && lastBatch) {
    return { kind: 'retry-window', dateFrom: lastBatch.dateFrom, dateTo: lastBatch.dateTo };
  }

  if (historicDate.getTime() > KSEF_FIRST_DAY.getTime()) {
    const dayTo = historicDate;
    const sevenDaysBefore = addDays(dayTo, -KSEF_WINDOW);
    const dayFrom =
      sevenDaysBefore.getTime() > KSEF_FIRST_DAY.getTime() ? sevenDaysBefore : KSEF_FIRST_DAY;
    return {
      kind: 'next-window',
      dateFrom: ksefMidnight(dayFrom),
      dateTo: ksefMidnight(dayTo),
      nextHistoricDate: dayFrom,
      failedAttempts: attempts || null,
      failedWindow:
        attempts && lastBatch
          ? {
              dateFrom: lastBatch.dateFrom,
              dateTo: lastBatch.dateTo,
              error: batchError(lastBatch.content),
            }
          : null,
    };
  }

  return { kind: 'idle' };
}
