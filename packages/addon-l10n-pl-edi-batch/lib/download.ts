// The "download parts" retry decisions of the KSeF batch download, ported
// from Odoo 20's l10n_pl_edi_batch/models/batch_download.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/batch_download.py
//   _cron_download (:424-438), do_download (:426-437)
//   _retry_download (:561-570)
//   _raise_retry_count (:572-584)
//
// The HTTP download, the attachment storage and the cron triggers stay with
// the caller.

import {
  HISTORIC_REQUEST_DELAY_MS,
  ODOO_ERROR,
  ODOO_ERROR_DESCRIPTION,
  type BatchKind,
  type BatchState,
} from './constants';
import { expBackoffDelay } from './dates';
import { batchIsExpired, stateFromContent } from './state';
import type { BatchContent, BatchPartSnapshot } from './types';

/** The UserError text of a failed part download (batch_part.py:78-81). */
export function downloadFailureMessage(partName: string, error: string): string {
  return `Couldn't download KSeF batch part ${partName}: ${error}`;
}

/** The retry reason of a corrupt ZIP (batch_download.py:450-453). */
export function corruptZipErrorMessage(error: string): string {
  return `The KSeF batch ZIP is corrupt: ${error}`;
}

/** The indexes of the parts whose decrypted file is missing (batch_download.py:428-429). */
export function missingPartIndexes(parts: readonly BatchPartSnapshot[]): number[] {
  const indexes: number[] = [];
  parts.forEach((part, index) => {
    if (!part.decrypted) {
      indexes.push(index);
    }
  });
  return indexes;
}

export interface RetryCountInput {
  readonly retryCount: number;
  readonly content: BatchContent | null;
  readonly parts: readonly BatchPartSnapshot[];
  readonly dateExpiry: Date | null;
  readonly now: Date;
  readonly error: string;
}

export interface RetryCountOutcome {
  /** The counted retry (batch_download.py:577). */
  readonly retryCount: number;
  /** The content, replaced by the Odoo error when the batch failed. */
  readonly content: BatchContent | null;
  /** Whether the batch can no longer be retried. */
  readonly failed: boolean;
}

/**
 * _raise_retry_count (batch_download.py:572-584): count a retry, then decide
 * from the recomputed state whether the batch can be retried. When it cannot,
 * its content becomes the 999 "Odoo Error" status carrying `error`.
 */
export function raiseRetryCount(input: RetryCountInput): RetryCountOutcome {
  const retryCount = input.retryCount + 1;
  const isExpired = batchIsExpired(input.dateExpiry, retryCount, input.now);
  const state = stateFromContent({
    content: input.content,
    retryCount,
    parts: input.parts,
    isExpired,
  });
  const failed = state === 'failed';
  return {
    retryCount,
    content: failed
      ? {
          ...(input.content ?? {}),
          status: { code: ODOO_ERROR, description: ODOO_ERROR_DESCRIPTION, details: [input.error] },
        }
      : input.content,
    failed,
  };
}

export interface RetryDownloadInput extends RetryCountInput {
  readonly kind: BatchKind;
}

export interface RetryDownloadDecision extends RetryCountOutcome {
  /** Set while the batch can be retried: the download cron runs again then. */
  readonly retryDownloadInMs: number | null;
  /** Set when a historic window failed for good: the historic cron runs again then. */
  readonly triggerHistoricInMs: number | null;
}

/**
 * _retry_download (batch_download.py:561-570): count the retry and schedule the
 * next download with an exponential backoff; after the last retry, a historic
 * window is requested again in 5 minutes.
 */
export function retryDownload(input: RetryDownloadInput): RetryDownloadDecision {
  const outcome = raiseRetryCount(input);
  return {
    ...outcome,
    retryDownloadInMs: outcome.failed ? null : expBackoffDelay(outcome.retryCount),
    triggerHistoricInMs:
      outcome.failed && input.kind === 'historic' ? HISTORIC_REQUEST_DELAY_MS : null,
  };
}

export interface DownloadRunInput extends RetryCountInput {
  readonly kind: BatchKind;
  /** The company's batches in the downloading state, latest date_to first. */
  readonly downloadingBatchIds: readonly number[];
  /** The state recomputed after the part was stored. */
  readonly stateAfterPart: BatchState;
  /** The download error, or null when the part downloaded. */
  readonly partDownloadError: string | null;
}

export type DownloadRunDecision =
  | { readonly kind: 'idle' }
  | {
      readonly kind: 'downloaded-part';
      readonly partIndex: number | null;
      /** Odoo's return value: len(missing_parts) - 1. */
      readonly remaining: number;
      readonly triggerImport: boolean;
    }
  | { readonly kind: 'failed-part'; readonly retry: RetryDownloadDecision };

/**
 * do_download (batch_download.py:426-437): one part per run. A failed part is
 * retried through _retry_download and the run reports no progress; a stored
 * part triggers the import once the batch is no longer downloading, and
 * returns the parts left after it.
 */
export function downloadRunDecision(input: DownloadRunInput): DownloadRunDecision {
  if (input.downloadingBatchIds.length === 0) {
    return { kind: 'idle' };
  }
  if (input.partDownloadError !== null) {
    return { kind: 'failed-part', retry: retryDownload(input) };
  }
  const missing = missingPartIndexes(input.parts);
  return {
    kind: 'downloaded-part',
    partIndex: missing[0] ?? null,
    remaining: missing.length - 1,
    triggerImport: input.stateAfterPart !== 'downloading',
  };
}
