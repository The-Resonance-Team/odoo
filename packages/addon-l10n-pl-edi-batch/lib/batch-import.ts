// The "merge parts, import bills" planning of the KSeF batch download, ported
// from Odoo 20's l10n_pl_edi_batch/models/batch_download.py.
//
// Source: odoo-old/addons/l10n_pl_edi_batch/models/batch_download.py
//   _cron_import (:440-554), do_import (:444-554)
//
// Creating the bill, writing it, attaching the XML, posting messages, storing
// the PDF and committing stay with the caller.

import type { BatchKind } from './constants';
import { ksefDatetimeToUtc } from './dates';
import type { BatchSnapshot, BillSnapshot, KsefPackage } from './types';

/** The KSeF numbers of the XML files of a ZIP, as Odoo's set comprehension (batch_download.py:472-476). */
export function ksefNumbersFromZipNames(names: readonly string[]): string[] {
  const numbers: string[] = [];
  for (const name of names) {
    if (name.endsWith('.xml')) {
      const number = name.slice(0, -'.xml'.length);
      if (!numbers.includes(number)) {
        numbers.push(number);
      }
    }
  }
  return numbers;
}

const EXCLUDED_STATUSES = ['fetch_ready', 'fetch_failed'];

function isAlreadyImported(
  bill: BillSnapshot,
  companyId: number,
  wanted: ReadonlySet<string>,
): boolean {
  return (
    bill.companyId === companyId &&
    bill.moveType === 'in_invoice' &&
    wanted.has(bill.ksefNumber) &&
    // Odoo's 'not in' also matches a null status (SQL NULL is kept by the ORM).
    !EXCLUDED_STATUSES.includes(bill.status ?? '')
  );
}

/** KSeF numbers already imported (batch_download.py:477-483): those bills are skipped. */
export function existingImportedNumbers(
  zipNumbers: readonly string[],
  bills: readonly BillSnapshot[],
  companyId: number,
): Set<string> {
  const wanted = new Set(zipNumbers);
  const existing = new Set<string>();
  for (const bill of bills) {
    if (isAlreadyImported(bill, companyId, wanted)) {
      existing.add(bill.ksefNumber);
    }
  }
  return existing;
}

/**
 * The KSeF numbers left to import (batch_download.py:485). Odoo iterates a
 * Python set, whose order is unspecified; this port keeps the ZIP order, a
 * deliberate deterministic choice recorded in the ledger.
 */
export function newKsefNumbers(
  zipNumbers: readonly string[],
  bills: readonly BillSnapshot[],
  companyId: number,
): string[] {
  const existing = existingImportedNumbers(zipNumbers, bills, companyId);
  return zipNumbers.filter((number) => !existing.has(number));
}

/**
 * Half-fetched bills by KSeF number (batch_download.py:486-490): bills of the
 * company with one of the new numbers, whatever their status.
 */
export function halfFetchedBills(
  newNumbers: readonly string[],
  bills: readonly BillSnapshot[],
  companyId: number,
): Map<string, number[]> {
  const wanted = new Set(newNumbers);
  const grouped = new Map<string, number[]>();
  for (const bill of bills) {
    if (
      bill.companyId === companyId &&
      bill.moveType === 'in_invoice' &&
      wanted.has(bill.ksefNumber)
    ) {
      const ids = grouped.get(bill.ksefNumber) ?? [];
      ids.push(bill.id);
      grouped.set(bill.ksefNumber, ids);
    }
  }
  return grouped;
}

export type ImportTarget =
  | {
      readonly kind: 'create';
      readonly values: { move_type: 'in_invoice'; l10n_pl_edi_number: string };
    }
  | { readonly kind: 'fill'; readonly moveIds: readonly number[] };

/**
 * The bill to write a ZIP XML into (batch_download.py:493): the half-fetched
 * one when the single download left it, else a new vendor bill carrying the
 * KSeF number. Odoo assumes one half-fetched bill per number; several ids are
 * returned here because `grouped` can yield a recordset.
 */
export function importTarget(
  number: string,
  halfFetched: ReadonlyMap<string, readonly number[]>,
): ImportTarget {
  const moveIds = halfFetched.get(number);
  if (moveIds && moveIds.length > 0) {
    return { kind: 'fill', moveIds };
  }
  return { kind: 'create', values: { move_type: 'in_invoice', l10n_pl_edi_number: number } };
}

export interface KsefXmlAttachmentInput {
  readonly ksefNumber: string;
  readonly companyId: number;
  readonly moveId: number;
  readonly xml: Uint8Array;
}

/** The bill XML attachment values (batch_download.py:500-510). */
export function ksefXmlAttachmentValues(input: KsefXmlAttachmentInput): Record<string, unknown> {
  return {
    name: `KSeF-${input.ksefNumber.replaceAll('/', '_')}.xml`,
    description: 'KSeF Fetched Invoice XML',
    mimetype: 'application/xml',
    company_id: input.companyId,
    res_model: 'account.move',
    res_id: input.moveId,
    res_field: 'l10n_pl_edi_attachment_file',
    raw: input.xml,
  };
}

/**
 * The window requested for the rest of a truncated export (batch_download.py:536-539):
 * from where KSeF stopped to the end of the same window. Odoo would raise a
 * KeyError without lastPermanentStorageDate; this port throws an Error.
 */
export function truncatedRestRequest(
  ksefPackage: KsefPackage,
  batchDateTo: Date,
): { readonly dateFrom: Date; readonly dateTo: Date } | null {
  if (!ksefPackage.isTruncated) {
    return null;
  }
  if (!ksefPackage.lastPermanentStorageDate) {
    throw new Error('A truncated KSeF package has no lastPermanentStorageDate');
  }
  return { dateFrom: ksefDatetimeToUtc(ksefPackage.lastPermanentStorageDate), dateTo: batchDateTo };
}

export type PostImportDecision =
  | { readonly kind: 'request-rest'; readonly dateFrom: Date; readonly dateTo: Date }
  | { readonly kind: 'historic-next' }
  | { readonly kind: 'none' };

/**
 * What the import triggers once a batch is imported (batch_download.py:536-543):
 * the rest of a truncated window, else the next historic window, else nothing.
 */
export function postImportDecision(input: {
  readonly ksefPackage: KsefPackage;
  readonly kind: BatchKind;
  readonly batchDateTo: Date;
}): PostImportDecision {
  const rest = truncatedRestRequest(input.ksefPackage, input.batchDateTo);
  if (rest) {
    return { kind: 'request-rest', ...rest };
  }
  if (input.kind === 'historic') {
    return { kind: 'historic-next' };
  }
  return { kind: 'none' };
}

/**
 * The time budget of an import run (batch_download.py:533-535): once the
 * deadline is past, the next run imports the rest, unless this was the last
 * bill.
 */
export function importTimeBudgetReached(
  importedCount: number,
  totalCount: number,
  monotonicNow: number,
  deadline: number,
): boolean {
  return importedCount < totalCount && monotonicNow >= deadline;
}

/** Odoo's order='date_to desc' on the company batches (batch_download.py:226-228). */
export function latestBatchByDateTo(batches: readonly BatchSnapshot[]): BatchSnapshot | null {
  return (
    [...batches].sort((left, right) => right.dateTo.getTime() - left.dateTo.getTime())[0] ?? null
  );
}

/** The work left for a company after one import: len(batches) - 1 (batch_download.py:544). */
export function importRemaining(batches: readonly BatchSnapshot[]): number {
  return batches.length - 1;
}
