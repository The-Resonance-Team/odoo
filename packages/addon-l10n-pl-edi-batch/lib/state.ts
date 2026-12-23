// Computed-field behavior of the KSeF batch download, ported from Odoo 20's
// l10n_pl_edi_batch/models/batch_download.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/batch_download.py
//   _compute_error (:121-131)
//   _get_kind (:133-140)
//   _get_package (:153-155)
//   _get_state_by_code (:157-171)
//   _compute_state (:173-177)
//   _compute_date_expiry (:185-189)
//   _compute_is_expired (:191-198)
//   _gc_batch_downloads (:207-215)
//
// The ORM computes and the recordset searches stay with the caller.

import {
  GC_BATCH_AGE_DAYS,
  KSEF_AFTER_HWM,
  KSEF_IN_PROGRESS,
  KSEF_READY,
  MAX_RETRIES,
  type BatchKind,
  type BatchState,
} from './constants';
import { ksefDatetimeToUtc } from './dates';
import type { BatchContent, BatchPartSnapshot, KsefPackage } from './types';

const MS_PER_DAY = 86_400_000;

/** _compute_error (batch_download.py:121-131): the KSeF status as one message, or null. */
export function batchError(content: BatchContent | null): string | null {
  const ksefStatus = content?.status ?? {};
  const code = ksefStatus.code;
  if (!code || code === KSEF_IN_PROGRESS || code === KSEF_READY) {
    return null;
  }
  const description = ksefStatus.description;
  const lines = [
    description ? `${code}: ${description}` : String(code),
    ...(ksefStatus.details ?? []),
  ];
  return lines.join('\n');
}

/**
 * _get_kind (batch_download.py:133-140): a today batch ends when it is
 * requested, a historic one ends at least a day before its creation.
 */
export function batchKind(dateTo: Date | null, createDate: Date): BatchKind {
  if (dateTo && dateTo.getTime() <= createDate.getTime() - MS_PER_DAY) {
    return 'historic';
  }
  return 'today';
}

/** _get_package (batch_download.py:153-155). */
export function batchPackage(content: BatchContent | null): KsefPackage {
  return content?.package ?? {};
}

export interface StateByCodeInput {
  readonly code: number;
  readonly retryCount: number;
  readonly parts: readonly BatchPartSnapshot[];
  readonly isExpired: boolean;
}

/**
 * _get_state_by_code (batch_download.py:157-171): 420 is done (after KSeF's
 * high water mark); an unknown code or too many retries fails; 100 waits; 200
 * with parts waits for their download, or is done without parts; anything else
 * (200 with every part decrypted included) is done.
 */
export function stateByCode(input: StateByCodeInput): BatchState {
  const { code, retryCount, parts, isExpired } = input;
  if (code === KSEF_AFTER_HWM) {
    return 'done';
  }
  if ((code !== KSEF_IN_PROGRESS && code !== KSEF_READY) || retryCount > MAX_RETRIES) {
    return 'failed';
  }
  if (code === KSEF_IN_PROGRESS) {
    return 'requested';
  }
  if (code === KSEF_READY && parts.length > 0) {
    const partsMissing = parts.some((part) => !part.decrypted);
    if (partsMissing) {
      return isExpired ? 'failed' : 'downloading';
    }
    return 'downloaded';
  }
  return 'done';
}

export interface StateFromContentInput {
  readonly content: BatchContent | null;
  readonly retryCount: number;
  readonly parts: readonly BatchPartSnapshot[];
  readonly isExpired: boolean;
}

/** _compute_state (batch_download.py:173-177): a missing code reads as 100. */
export function stateFromContent(input: StateFromContentInput): BatchState {
  const code = input.content?.status?.code || KSEF_IN_PROGRESS;
  return stateByCode({
    code,
    retryCount: input.retryCount,
    parts: input.parts,
    isExpired: input.isExpired,
  });
}

/** _compute_date_expiry (batch_download.py:185-189): the package expiration in UTC, or null. */
export function batchDateExpiry(content: BatchContent | null): Date | null {
  const dateExpiry = content?.packageExpirationDate;
  return dateExpiry ? ksefDatetimeToUtc(dateExpiry) : null;
}

/**
 * _compute_is_expired (batch_download.py:191-198): the package expired, or
 * more retries than allowed.
 */
export function batchIsExpired(dateExpiry: Date | null, retryCount: number, now: Date): boolean {
  return (dateExpiry !== null && dateExpiry.getTime() < now.getTime()) || retryCount > MAX_RETRIES;
}

/**
 * _gc_batch_downloads (batch_download.py:207-215): delete batches done or
 * failed more than 30 days ago; the last write stands for the finish time.
 */
export function shouldGcBatch(writeDate: Date, state: BatchState, now: Date): boolean {
  return (
    writeDate.getTime() < now.getTime() - GC_BATCH_AGE_DAYS * MS_PER_DAY &&
    (state === 'done' || state === 'failed')
  );
}

/** The states a batch is still working through (batch_download.py:298-303, 350-353). */
export const IN_PROGRESS_STATES = ['requested', 'downloading', 'downloaded'] as const;

export function isInProgress(state: BatchState): boolean {
  return (IN_PROGRESS_STATES as readonly string[]).includes(state);
}
