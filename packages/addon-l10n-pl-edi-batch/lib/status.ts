// The "status check" decisions of the KSeF batch download, ported from Odoo
// 20's l10n_pl_edi_batch/models/batch_download.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/batch_download.py
//   _cron_check_status (:385-422), check_status (:392-420)
//
// The KSeF request, the batch update, the cron triggers and the retry count
// writes stay with the caller.

import {
  HISTORIC_REQUEST_DELAY_MS,
  MAX_RETRIES,
  type BatchKind,
  type BatchState,
} from './constants';
import { expBackoffDelay } from './dates';

export interface CheckStatusInput {
  /** The batch state after its content was updated. */
  readonly state: BatchState;
  readonly kind: BatchKind;
  readonly retryCount: number;
  /** How many requested batches the company has. */
  readonly requestedBatchCount: number;
}

export interface CheckStatusDecision {
  /** A ready package: the retries start again from zero. */
  readonly resetRetryCount: boolean;
  readonly triggerDownload: boolean;
  readonly triggerHistoricInMs: number | null;
  /** The new retry_count, when one is counted. */
  readonly retryCountUpdate: number | null;
  readonly retryCheckInMs: number | null;
  /** This batch no longer waits: check the next requested one right away. */
  readonly triggerCheckAgain: boolean;
}

/**
 * check_status (batch_download.py:392-420): a ready package triggers the
 * download; a done historic batch (empty window) or a failed historic one
 * moves the history on in 5 minutes; a still-requested batch counts a retry
 * and is checked again after 10 * 2**retry_count seconds, as long as the
 * retries are not exhausted. When the batch is no longer requested and another
 * one waits, the status cron runs again at once.
 */
export function checkStatusDecision(input: CheckStatusInput): CheckStatusDecision {
  const decision: CheckStatusDecision = {
    resetRetryCount: false,
    triggerDownload: false,
    triggerHistoricInMs: null,
    retryCountUpdate: null,
    retryCheckInMs: null,
    triggerCheckAgain: input.state !== 'requested' && input.requestedBatchCount > 1,
  };
  if (input.state === 'downloading') {
    return { ...decision, resetRetryCount: true, triggerDownload: true };
  }
  if (input.state === 'done' && input.kind === 'historic') {
    return { ...decision, triggerHistoricInMs: HISTORIC_REQUEST_DELAY_MS };
  }
  if (input.state === 'requested') {
    if (input.retryCount <= MAX_RETRIES) {
      const retryCountUpdate = input.retryCount + 1;
      return { ...decision, retryCountUpdate, retryCheckInMs: expBackoffDelay(retryCountUpdate) };
    }
    return decision;
  }
  if (input.state === 'failed' && input.kind === 'historic') {
    return { ...decision, triggerHistoricInMs: HISTORIC_REQUEST_DELAY_MS };
  }
  return decision;
}
