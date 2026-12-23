// The "request recent bills" decisions of the KSeF batch download, ported
// from Odoo 20's l10n_pl_edi_batch/models/batch_download.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/batch_download.py
//   _get_today_in_progress (:297-303)
//   _request_today (:305-344)
//
// The ORM searches, the batch creation and the cron triggers stay with the
// caller; this module decides the window and the side values.

import { HISTORIC_REQUEST_DELAY_MS, TODAY_REQUEST_DELAY_MS } from './constants';
import { addDays, ksefDatetimeToUtc, ksefMidnight, startOfUtcDay } from './dates';
import { batchPackage, isInProgress } from './state';
import type { BatchSnapshot } from './types';

/** Where _request_today took its start date from (batch_download.py:316-333). */
export type TodayDateFromSource =
  | 'last-done-package'
  | 'last-done-empty'
  | 'first-failed'
  | 'first-request';

export interface TodayRequestInput {
  /** The company's batches: Odoo narrows them with its own search domains. */
  readonly batches: readonly BatchSnapshot[];
  /** fields.Date.today(), as a date. */
  readonly today: Date;
  /** fields.Datetime.now(). */
  readonly now: Date;
  /** res.company.l10n_pl_edi_batch_historic_date, or null when unset. */
  readonly historicDate: Date | null;
}

export type TodayRequestDecision =
  | { readonly kind: 'in-progress' }
  | {
      readonly kind: 'request';
      readonly dateFrom: Date;
      readonly dateTo: Date;
      readonly source: TodayDateFromSource;
      /** Set on the first today request: the history ends where it starts. */
      readonly historicDateUpdate: Date | null;
      /** Set on the first today request: run the historic cron after this delay. */
      readonly triggerHistoricInMs: number | null;
    };

/** _get_today_in_progress (batch_download.py:297-303): is a today batch still working? */
export function todayInProgress(batches: readonly BatchSnapshot[]): boolean {
  return batches.some((batch) => batch.kind === 'today' && isInProgress(batch.state));
}

/** account_move.py:28-32: was a today batch requested within the cooldown? */
export function recentlyRequested(batches: readonly BatchSnapshot[], now: Date): boolean {
  const threshold = now.getTime() - TODAY_REQUEST_DELAY_MS;
  return batches.some((batch) => batch.dateTo.getTime() > threshold);
}

/** Odoo's order='create_date desc', with the id as a deterministic tie-break. */
function latestByCreateDate(batches: readonly BatchSnapshot[]): BatchSnapshot | undefined {
  return [...batches].sort(
    (left, right) => right.createDate.getTime() - left.createDate.getTime() || right.id - left.id,
  )[0];
}

/** Odoo's order='create_date, id'. */
function firstByCreateDate(batches: readonly BatchSnapshot[]): BatchSnapshot | undefined {
  return [...batches].sort(
    (left, right) => left.createDate.getTime() - right.createDate.getTime() || left.id - right.id,
  )[0];
}

/**
 * _request_today (batch_download.py:305-344): nothing is requested while a
 * today batch is in progress. The window starts where the last done today
 * batch stopped (its package's high water mark, or the last stored invoice for
 * a truncated export, or its own start when the export was empty), else where
 * the first today batch started when all failed, else yesterday midnight in
 * Polish time. The first request also sets the history's end date.
 */
export function requestTodayDecision(input: TodayRequestInput): TodayRequestDecision {
  const { batches, today, now, historicDate } = input;
  const todayBatches = batches.filter((batch) => batch.kind === 'today');

  if (todayInProgress(batches)) {
    return { kind: 'in-progress' };
  }

  const yesterday = startOfUtcDay(addDays(today, -1));
  const lastDone = latestByCreateDate(todayBatches.filter((batch) => batch.state === 'done'));
  let dateFrom: Date;
  let source: TodayDateFromSource;

  if (lastDone) {
    const ksefPackage = batchPackage(lastDone.content);
    // start from the last downloaded KSeF storage time (or from where the package was truncated)
    const dateKey = ksefPackage.isTruncated
      ? 'lastPermanentStorageDate'
      : 'permanentStorageHwmDate';
    const lastStorageDate = ksefPackage[dateKey];
    if (lastStorageDate) {
      dateFrom = ksefDatetimeToUtc(lastStorageDate);
      source = 'last-done-package';
    } else {
      // KSeF had not stored the bills of that window yet: ask again from its start
      dateFrom = lastDone.dateFrom;
      source = 'last-done-empty';
    }
  } else {
    const firstToday = firstByCreateDate(todayBatches);
    if (firstToday) {
      // none is in progress nor done: all failed, restart where the first one did
      dateFrom = firstToday.dateFrom;
      source = 'first-failed';
    } else {
      dateFrom = ksefMidnight(yesterday);
      source = 'first-request';
    }
  }

  const setsHistoricDate = !historicDate;
  return {
    kind: 'request',
    dateFrom,
    dateTo: now,
    source,
    historicDateUpdate: setsHistoricDate ? yesterday : null,
    triggerHistoricInMs: setsHistoricDate ? HISTORIC_REQUEST_DELAY_MS : null,
  };
}
