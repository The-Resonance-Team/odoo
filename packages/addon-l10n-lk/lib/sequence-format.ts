// Pure port of the Sri Lanka sequence-format helpers from l10n_lk.
// Source: odoo-old/addons/l10n_lk/models/account_move.py:131-162 (last
// sequence query), 190-214 (format param), 217-226 (next format). The
// standard sequence_mixin fallback stays with the caller: each function here
// returns null or the unchanged input when Odoo would call super().

import {
  LK_MONTH_ABBR,
  LK_MONTH_BY_ABBR,
  LK_TAX_INVOICE_FORMAT,
  type LkMoveDateInput,
  lkMoveDate,
  matchLkTaxInvoice,
  truncateLkYear,
} from './sequence';

export type LkSequenceNumberReset = 'never';

export interface LkSequenceFormatValues {
  /** Odoo's format_values is a plain dict; the named keys below are the LK set. */
  readonly [key: string]: string | number;
  readonly year: number;
  readonly year_length: number;
  readonly year_end: number;
  readonly year_end_length: number;
  readonly month: number;
  readonly month_abbr: string;
  readonly journal_code: string;
  readonly seq: number;
  readonly seq_length: number;
  readonly suffix: string;
}

export interface LkSequenceFormatParam {
  readonly format: typeof LK_TAX_INVOICE_FORMAT;
  readonly values: LkSequenceFormatValues;
}

/**
 * _deduce_sequence_number_reset (account_move.py:190-194) for a move where
 * useLkTaxInvoiceSequence is true: LK sequences never reset. Null means the
 * name is not an LK name, so Odoo calls super().
 */
export function lkDeduceSequenceNumberReset(
  name: string | null | undefined,
): LkSequenceNumberReset | null {
  return matchLkTaxInvoice(name) ? 'never' : null;
}

/**
 * _get_sequence_format_param (account_move.py:196-214) for a move where
 * useLkTaxInvoiceSequence is true: parse an LK name into the format and the
 * ten values Odoo returns. Null means Odoo falls back to super() (non-string
 * previous, no regex match, or an unknown month).
 */
export function lkSequenceFormatParam(
  previous: string | null | undefined,
): LkSequenceFormatParam | null {
  const match = typeof previous === 'string' ? matchLkTaxInvoice(previous) : null;
  if (!match) {
    return null;
  }
  const month = LK_MONTH_BY_ABBR[match.monthAbbr];
  if (!month) {
    return null;
  }
  return {
    format: LK_TAX_INVOICE_FORMAT,
    values: {
      year: Number(match.year),
      year_length: match.year.length,
      year_end: 0,
      year_end_length: 0,
      month,
      month_abbr: match.monthAbbr,
      journal_code: match.journalCode,
      seq: Number(match.seq),
      seq_length: match.seq.length,
      suffix: match.suffix || '',
    },
  };
}

/**
 * LK_TAX_INVOICE_FORMAT.format(**values) for the LK placeholders
 * (account_move.py:33): zero-padded year and sequence, textual month, journal
 * code and suffix.
 */
export function formatLkTaxInvoice(values: LkSequenceFormatValues): string {
  const year = String(values.year).padStart(values.year_length, '0');
  const seq = String(values.seq).padStart(values.seq_length, '0');
  return `${year}${values.month_abbr}_${values.journal_code}_${seq}${values.suffix}`;
}

/**
 * _get_next_sequence_format (account_move.py:217-226) for a move where
 * useLkTaxInvoiceSequence is true: after the standard format is computed, the
 * LK override refreshes year/month from the move date
 * so the date part stays accurate even though the sequence never resets. The
 * seq is left at the last used number; the caller increments it.
 */
export function lkNextSequenceFormat(
  param: LkSequenceFormatParam,
  input: LkMoveDateInput,
): LkSequenceFormatParam {
  if (param.format !== LK_TAX_INVOICE_FORMAT) {
    return param;
  }
  const moveDate = lkMoveDate(input);
  return {
    format: param.format,
    values: {
      ...param.values,
      year: truncateLkYear(moveDate.year, param.values.year_length),
      month: moveDate.month,
      month_abbr: LK_MONTH_ABBR[moveDate.month] as string,
    },
  };
}

/** One account.move row the LK last-sequence query can see. */
export interface LkSequenceCandidate {
  readonly id: number | bigint;
  readonly journalId: number | bigint;
  readonly name: string;
  readonly sequenceNumber: number;
  readonly sequencePrefix: string | null;
}

export interface LkLastSequenceOptions {
  readonly journalId: number | bigint;
  readonly excludeId?: number | bigint | null;
  /** with_prefix: restrict to this sequence_prefix when given. */
  readonly withPrefix?: string | null;
}

/**
 * _get_last_sequence (account_move.py:131-162) for a move where
 * useLkTaxInvoiceSequence is true, as a pure selection: among the
 * rows of the journal whose name matches the LK pattern, excluding the origin
 * record and (when given) another prefix, take the greatest sequence_number.
 * The SQL query itself is out of scope. A sequence_number tie keeps the first
 * input row; Odoo leaves that order to PostgreSQL, so it is not claimed as
 * parity.
 */
export function lkLastSequence(
  candidates: readonly LkSequenceCandidate[],
  options: LkLastSequenceOptions,
): string | null {
  let best: LkSequenceCandidate | null = null;
  for (const candidate of candidates) {
    if (candidate.journalId !== options.journalId || candidate.name === '/') {
      continue;
    }
    if (options.excludeId != null && candidate.id === options.excludeId) {
      continue;
    }
    if (options.withPrefix != null && candidate.sequencePrefix !== options.withPrefix) {
      continue;
    }
    if (!matchLkTaxInvoice(candidate.name)) {
      continue;
    }
    if (!best || candidate.sequenceNumber > best.sequenceNumber) {
      best = candidate;
    }
  }
  return best ? best.name : null;
}
