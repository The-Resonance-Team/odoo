// The batching decision of `trigger_next_batch` (verifactu_document.py:971-1039), without
// the cron and database parts.
import { BATCH_LIMIT } from './batch';

export interface BatchDocument {
  id: string;
  chainIndex: number | null;
  /** Document state; falsy while the document still waits to be sent. */
  state?: string | null;
}

export interface SendBatchResult {
  /** The batch's documents after the attempt, with their updated state. */
  documents: BatchDocument[];
  /** The issuer's next allowed batch time after the response, if any. */
  nextBatchTime: Date | null;
}

/** One issuer group: documents of one company and one ObligadoEmision. */
export interface IssuerBatchInput {
  documents: BatchDocument[];
  nextBatchTime: Date | null;
  /** True when the row lock could not be taken (Odoo catches UserError and skips sending). */
  locked?: boolean;
  /** Performs one batch send; the real SOAP call is the caller's. */
  sendBatch: (documents: BatchDocument[]) => SendBatchResult;
}

export interface BatchTriggerPlan {
  /** Ids of every batch sent, in order. */
  sentBatches: string[][];
  /** Time the cron must run again, or null when nothing is left. */
  nextTriggerTime: Date | null;
}

function minDate(current: Date | null, candidate: Date | null): Date | null {
  if (!candidate) return current;
  if (!current) return candidate;
  return candidate.getTime() < current.getTime() ? candidate : current;
}

/**
 * `trigger_next_batch` (verifactu_document.py:971-1039) as a plan. Documents are chained
 * in `chain_index` order and sent in full batches of `BATCH_LIMIT` regardless of the
 * waiting time; the remainder is sent only when the issuer has no next-batch time or it has
 * passed, otherwise it is deferred. Any document still unsent afterwards re-triggers the
 * cron at 60 seconds or the issuer's next batch time, whichever is later.
 */
export function planNextBatch(
  issuers: IssuerBatchInput[],
  options: { now: Date; batchLimit?: number },
): BatchTriggerPlan {
  const batchLimit = options.batchLimit ?? BATCH_LIMIT;
  const now = options.now;
  const sentBatches: string[][] = [];
  let nextTriggerTime: Date | null = null;

  const states = issuers.map((issuer) => ({
    issuer,
    documentsById: new Map(issuer.documents.map((document) => [document.id, document])),
    nextBatchTime: issuer.nextBatchTime,
  }));

  const send = (state: (typeof states)[number], documents: BatchDocument[]): void => {
    const result = state.issuer.sendBatch(documents);
    sentBatches.push(documents.map((document) => document.id));
    for (const document of result.documents) state.documentsById.set(document.id, document);
    state.nextBatchTime = result.nextBatchTime;
  };

  for (const state of states) {
    if (state.issuer.locked) continue;
    const sorted = [...state.issuer.documents].sort(
      (left, right) => (left.chainIndex ?? 0) - (right.chainIndex ?? 0),
    );
    let start = 0;
    let nextBatch = sorted.slice(start, start + batchLimit);
    while (nextBatch.length === batchLimit) {
      send(state, nextBatch);
      start += batchLimit;
      nextBatch = sorted.slice(start, start + batchLimit);
    }
    if (nextBatch.length === 0) continue;
    if (!state.nextBatchTime || now.getTime() >= state.nextBatchTime.getTime()) {
      send(state, nextBatch);
    } else {
      nextTriggerTime = minDate(nextTriggerTime, state.nextBatchTime);
    }
  }

  const in60Seconds = new Date(now.getTime() + 60_000);
  for (const state of states) {
    const unsent = [...state.documentsById.values()].some((document) => !document.state);
    if (!unsent) continue;
    const issuerNextTrigger =
      state.nextBatchTime && state.nextBatchTime.getTime() > in60Seconds.getTime()
        ? state.nextBatchTime
        : in60Seconds;
    nextTriggerTime = minDate(nextTriggerTime, issuerNextTrigger);
  }

  return { sentBatches, nextTriggerTime };
}
