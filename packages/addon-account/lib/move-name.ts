// Pure port of Odoo 20 account.move name computation.
// Source: odoo-old/addons/account/models/account_move.py:999-1027 and the
// sequence mixin helpers it calls (sequence_mixin.py:139-159).
// The database side of naming (_get_last_sequence queries, _set_next_sequence's
// locked increment and _inverse_name) stays with the caller.

import { type CalendarDate, compareCalendarDates } from './calendar-date';
import { type FiscalYearEnd, sequenceMatchesDate } from './sequence-date';
import { formatSequence } from './sequence-format';
import { getNextSequenceFormat, type NextSequenceFormatInput } from './sequence-start';

export interface MoveNameRecord {
  /** _origin.id, the last sort key of _compute_name. */
  readonly originId: bigint;
  readonly date: CalendarDate | null;
  readonly ref?: string | null;
  readonly state: string;
  readonly name?: string | null;
  readonly postedBefore?: boolean | null;
}

export interface MoveNameResult {
  /** The field value the compute would leave; null is Odoo's False. */
  readonly name: string | null;
  /** True when _compute_name would call _set_next_sequence (a database action). */
  readonly setNextSequence: boolean;
}

function compareNullableDates(left: CalendarDate | null, right: CalendarDate | null): number {
  if (left === null && right === null) {
    return 0;
  }
  // Python cannot compare False with a date; the field is required in Odoo, so
  // a missing date only sorts before a present one here.
  if (left === null) {
    return -1;
  }
  if (right === null) {
    return 1;
  }
  return compareCalendarDates(left, right);
}

function compareMoveNameRecords(left: MoveNameRecord, right: MoveNameRecord): number {
  const byDate = compareNullableDates(left.date, right.date);
  if (byDate !== 0) {
    return byDate;
  }
  const leftRef = left.ref ?? '';
  const rightRef = right.ref ?? '';
  if (leftRef !== rightRef) {
    return leftRef < rightRef ? -1 : 1;
  }
  return left.originId < right.originId ? -1 : left.originId > right.originId ? 1 : 0;
}

/**
 * _compute_name (account_move.py:999-1016) for a batch of moves: the records
 * are sorted by (date, ref, origin id) exactly like Odoo, then each record is
 * classified. A cancelled move keeps its name; a not-yet-posted move whose
 * sequence does not match its date is reset to no name; a dated, unnamed,
 * non-draft move asks for the next sequence. _inverse_name is not ported.
 */
export function computeMoveNames(
  records: readonly MoveNameRecord[],
  fiscalYearEnd: FiscalYearEnd = {},
): MoveNameResult[] {
  return [...records].sort(compareMoveNameRecords).map((record) => {
    if (record.state === 'cancel') {
      return { name: record.name ?? null, setNextSequence: false };
    }
    const moveHasName = !!record.name && record.name !== '/';
    if (!record.postedBefore && !sequenceMatchesDate(record.name, record.date, fiscalYearEnd)) {
      return { name: null, setNextSequence: false };
    }
    if (record.date && !moveHasName && record.state !== 'draft') {
      return { name: record.name ?? null, setNextSequence: true };
    }
    return { name: record.name ?? null, setNextSequence: false };
  });
}

export interface NamePlaceholderInput extends Omit<NextSequenceFormatInput, 'date'> {
  readonly name?: string | null;
  readonly date: CalendarDate | null;
}

/**
 * _compute_name_placeholder (account_move.py:1018-1027): the next sequence
 * formatted for display when the move has no name and no last sequence.
 */
export function computeNamePlaceholder(input: NamePlaceholderInput): string | null {
  if ((!input.name || input.name === '/') && input.date && !input.lastSequence) {
    const { format, values } = getNextSequenceFormat({ ...input, date: input.date });
    values.seq += 1;
    return formatSequence(format, values);
  }
  return null;
}
