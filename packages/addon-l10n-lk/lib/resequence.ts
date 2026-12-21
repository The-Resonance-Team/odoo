// Pure port of the Sri Lanka resequence name computation.
// Source: odoo-old/addons/l10n_lk/models/account_resequence.py:18-79
// (_compute_new_values). The wizard record, its JSON blob and the database
// save/resequence stay with the caller.

import { LK_MONTH_ABBR, matchLkTaxInvoice, parseLkDate, truncateLkYear } from './sequence';
import { formatLkTaxInvoice, lkSequenceFormatParam } from './sequence-format';

/** One entry of the wizard's new_values mapping. */
export interface LkResequenceEntry {
  readonly id: number;
  readonly currentName: string | null;
  /** Odoo's 'server-date': a YYYY-MM-DD string. */
  readonly serverDate: string;
}

export interface LkResequenceResult {
  /** entry id (as a string key) -> new_by_name */
  readonly newByName: Readonly<Record<string, string>>;
  /** entry id (as a string key) -> new_by_date */
  readonly newByDate: Readonly<Record<string, string>>;
}

/** _current_seq (account_resequence.py:37-39): the sequence number, or 0. */
function currentSeq(entry: LkResequenceEntry): number {
  const match = matchLkTaxInvoice(entry.currentName);
  return match ? Number(match.seq) : 0;
}

/**
 * _compute_new_values (account_resequence.py:18-79) for LK invoices: the base
 * sequence and year length come from first_name, each record's month
 * abbreviation from its own server date, and the two orderings (by current
 * name and by date) are numbered consecutively from the base. Null means
 * first_name is not an LK name, so the standard wizard computation applies.
 */
export function lkResequenceNames(
  entries: readonly LkResequenceEntry[],
  firstName: string,
): LkResequenceResult | null {
  const param = lkSequenceFormatParam(firstName);
  if (!param) {
    return null;
  }
  const { values } = param;
  const formatEntry = (entry: LkResequenceEntry, seq: number): string => {
    const moveDate = parseLkDate(entry.serverDate);
    return formatLkTaxInvoice({
      ...values,
      year: truncateLkYear(moveDate.year, values.year_length),
      month: moveDate.month,
      month_abbr: LK_MONTH_ABBR[moveDate.month] as string,
      seq,
    });
  };

  const byName = [...entries].sort((a, b) => {
    const seqDiff = currentSeq(a) - currentSeq(b);
    if (seqDiff !== 0) return seqDiff;
    if (a.serverDate !== b.serverDate) return a.serverDate < b.serverDate ? -1 : 1;
    const aName = a.currentName ?? '';
    const bName = b.currentName ?? '';
    if (aName !== bName) return aName < bName ? -1 : 1;
    return a.id - b.id;
  });
  const byDate = [...entries].sort((a, b) => {
    if (a.serverDate !== b.serverDate) return a.serverDate < b.serverDate ? -1 : 1;
    const aName = a.currentName ?? '';
    const bName = b.currentName ?? '';
    if (aName !== bName) return aName < bName ? -1 : 1;
    return a.id - b.id;
  });

  const newByName: Record<string, string> = {};
  byName.forEach((entry, index) => {
    newByName[String(entry.id)] = formatEntry(entry, values.seq + index);
  });
  const newByDate: Record<string, string> = {};
  byDate.forEach((entry, index) => {
    newByDate[String(entry.id)] = formatEntry(entry, values.seq + index);
  });
  return { newByName, newByDate };
}
