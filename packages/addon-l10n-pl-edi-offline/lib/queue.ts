// Pure port of the offline submission queue of Odoo 20's l10n_pl_edi_offline.
//
// Source: odoo-old/addons/l10n_pl_edi_offline/models/account_move.py
//   _l10n_pl_edi_defer_offline_queue (:319-340)
//   _cron_l10n_pl_edi_send_offline (:407-465), the queue and per-company
//   decisions: the domain (:410), the due filter (:430-433), the company rate
//   limit (:436-440), the batch slice (:442) and the retry delays (:424, :449-454,
//   :461-465)
import {
  DEFAULT_RATE_LIMIT_SECONDS,
  FAILURE_RETRY_MS,
  NEXT_BATCH_DELAY_MS,
  OFFLINE_BATCH_SIZE,
  OFFLINE_STATUSES,
} from './constants';

export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
export type Domain = readonly DomainLeaf[];

/** The queue domain (account_move.py:410): pending and failed offline invoices. */
export function offlineQueueDomain(): Domain {
  return [['l10n_pl_edi_status', 'in', OFFLINE_STATUSES]];
}

/**
 * The due filter (account_move.py:430-433): a move is submitted when its next
 * attempt is set and not in the future; an unset value is excluded like the SQL
 * '<=' domain.
 */
export function isDueForSubmission(nextAttempt: Date | null, now: Date): boolean {
  return nextAttempt !== null && nextAttempt <= now;
}

/** The company rate-limit gate (account_move.py:436-440): the deferred date, or null when free. */
export function companyRateLimitRetry(nextSend: Date | null, now: Date): Date | null {
  return nextSend !== null && nextSend > now ? nextSend : null;
}

/** The per-company slice (account_move.py:442): at most OFFLINE_BATCH_SIZE invoices. */
export interface CompanyBatch<T> {
  readonly batch: readonly T[];
  readonly remaining: readonly T[];
}

export function companyBatch<T>(
  moves: readonly T[],
  size: number = OFFLINE_BATCH_SIZE,
): CompanyBatch<T> {
  return { batch: moves.slice(0, size), remaining: moves.slice(size) };
}

/** account_move.py:454: the retry of an ordinary submission failure. */
export function failureRetryAt(now: Date): Date {
  return new Date(now.getTime() + FAILURE_RETRY_MS);
}

/** account_move.py:449-451: the rate-limit retry, Retry-After or 3600 seconds. */
export function rateLimitRetryAt(now: Date, retryAfterSeconds?: number | null): Date {
  const seconds = retryAfterSeconds || DEFAULT_RATE_LIMIT_SECONDS;
  return new Date(now.getTime() + seconds * 1000);
}

/** account_move.py:461: the company's next batch after a successful one. */
export function nextBatchAt(now: Date): Date {
  return new Date(now.getTime() + NEXT_BATCH_DELAY_MS);
}

/** A queued move as the deferral reads it. */
export interface QueuedMoveState {
  readonly id: string;
  readonly status: string | null;
}

export interface DeferOfflineQueueInput {
  readonly moves: readonly QueuedMoveState[];
  /** str(error) in Odoo. */
  readonly error: string;
  readonly retryAt: Date;
  readonly rateLimited?: boolean;
}

export interface DeferOfflineQueuePlan {
  readonly failedMoveId: string;
  readonly failedMoveValues: {
    readonly l10n_pl_edi_status: 'offline_failed';
    readonly l10n_pl_edi_offline_error: string;
    readonly l10n_pl_edi_offline_next_attempt: Date;
  };
  /** The moves deferred by a rate limit, the failed one included. */
  readonly rateLimitedMoveIds: readonly string[];
  readonly companyNextSend: Date | null;
  readonly triggerAt: Date;
  /** The first-failure log message, or null when the move already failed before. */
  readonly messageBody: string | null;
}

/** account_move.py:331-339: the first-failure message without a rate limit. */
export const SUBMISSION_FAILED_MESSAGE =
  'Automatic KSeF submission failed. Odoo will retry in one hour. The latest error is available on the Polish extra-information page.';

/** account_move.py:331-336: the first-failure message after a rate limit. */
export const RATE_LIMITED_MESSAGE =
  'KSeF rate-limited the automatic submission. Odoo will resume after the requested delay. The latest error is available on the Polish extra-information page.';

/**
 * _l10n_pl_edi_defer_offline_queue (account_move.py:319-340): mark the first
 * move failed with the error and retry date, defer the rest on a rate limit
 * (company included), trigger the cron and log only the first failure.
 */
export function deferOfflineQueue(input: DeferOfflineQueueInput): DeferOfflineQueuePlan {
  const move = input.moves[0];
  if (!move) {
    throw new Error('deferOfflineQueue needs at least one move.');
  }
  const rateLimited = input.rateLimited ?? false;
  const firstFailure = move.status !== 'offline_failed';
  return {
    failedMoveId: move.id,
    failedMoveValues: {
      l10n_pl_edi_status: 'offline_failed',
      l10n_pl_edi_offline_error: input.error,
      l10n_pl_edi_offline_next_attempt: input.retryAt,
    },
    rateLimitedMoveIds: rateLimited ? input.moves.map((queued) => queued.id) : [],
    companyNextSend: rateLimited ? input.retryAt : null,
    triggerAt: input.retryAt,
    messageBody: firstFailure
      ? rateLimited
        ? RATE_LIMITED_MESSAGE
        : SUBMISSION_FAILED_MESSAGE
      : null,
  };
}

export interface CompanyDeferralPlan {
  readonly moveIds: readonly string[];
  readonly nextAttempt: Date;
  readonly triggerAt: Date;
}

/** account_move.py:437-440: a company over its rate limit defers its whole pending set. */
export function deferCompanyQueue(nextSend: Date, moveIds: readonly string[]): CompanyDeferralPlan {
  return { moveIds, nextAttempt: nextSend, triggerAt: nextSend };
}

export interface PostBatchPlan {
  readonly companyNextSend: Date;
  /** The remaining invoices, deferred to the next batch; null when the company is drained. */
  readonly remaining: CompanyDeferralPlan | null;
}

/** account_move.py:461-465: after a batch, schedule the company and its remaining invoices. */
export function postBatchPlan(now: Date, remainingMoveIds: readonly string[]): PostBatchPlan {
  const nextSend = nextBatchAt(now);
  return {
    companyNextSend: nextSend,
    remaining: remainingMoveIds.length > 0 ? deferCompanyQueue(nextSend, remainingMoveIds) : null,
  };
}
