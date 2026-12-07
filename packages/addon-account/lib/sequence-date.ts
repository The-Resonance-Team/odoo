// Pure port of Odoo 20 sequence date-range matching.
// Sources:
//   odoo-old/addons/account/models/sequence_mixin.py:132-159
//   odoo-old/addons/account/models/account_move.py:4457-4481

import {
  type CalendarDate,
  daysInMonth,
  getFiscalYear,
  makeCalendarDate,
  monthRange,
  parseCalendarDate,
} from './calendar-date';
import {
  deduceSequenceNumberReset,
  getSequenceFormatParam,
  type SequenceNumberReset,
  truncateYearToLength,
} from './sequence-format';

export interface SequenceDateRange {
  readonly start: CalendarDate;
  readonly end: CalendarDate;
  readonly forcedYearStart: number | null;
  readonly forcedYearEnd: number | null;
}

export interface FiscalYearEnd {
  readonly fiscalYearEndDay?: number;
  readonly fiscalYearEndMonth?: number;
}

/**
 * _get_sequence_date_range (sequence_mixin.py:132-141, overridden at
 * account_move.py:4457-4481).
 */
export function getSequenceDateRange(
  reset: SequenceNumberReset,
  date: CalendarDate,
  fiscalYearEnd: FiscalYearEnd = {},
): SequenceDateRange {
  const fiscalYearEndDay = fiscalYearEnd.fiscalYearEndDay ?? 31;
  const fiscalYearEndMonth = fiscalYearEnd.fiscalYearEndMonth ?? 12;
  const { year, month, day } = parseCalendarDate(date);
  if (reset === 'year_range' || reset === 'year_range_month') {
    const fiscal = getFiscalYear(date, fiscalYearEndDay, fiscalYearEndMonth);
    if (reset === 'year_range') {
      return {
        start: fiscal.dateFrom,
        end: fiscal.dateTo,
        forcedYearStart: null,
        forcedYearEnd: null,
      };
    }
    const forcedYearStart = parseCalendarDate(fiscal.dateFrom).year;
    const forcedYearEnd = parseCalendarDate(fiscal.dateTo).year;
    const [monthStart, monthEnd] = monthRange(date);
    const fiscalYearLastMonthMaxDay = daysInMonth(year, fiscalYearEndMonth);
    if (fiscalYearEndDay < fiscalYearLastMonthMaxDay && fiscalYearEndMonth === month) {
      if (day <= fiscalYearEndDay) {
        return {
          start: monthStart,
          end: makeCalendarDate(year, month, fiscalYearEndDay),
          forcedYearStart,
          forcedYearEnd,
        };
      }
      return {
        start: makeCalendarDate(year, month, fiscalYearEndDay + 1),
        end: monthEnd,
        forcedYearStart,
        forcedYearEnd,
      };
    }
    return { start: monthStart, end: monthEnd, forcedYearStart, forcedYearEnd };
  }
  if (reset === 'year') {
    return {
      start: makeCalendarDate(year, 1, 1),
      end: makeCalendarDate(year, 12, 31),
      forcedYearStart: null,
      forcedYearEnd: null,
    };
  }
  if (reset === 'month') {
    const [start, end] = monthRange(date);
    return { start, end, forcedYearStart: null, forcedYearEnd: null };
  }
  return {
    start: '0001-01-01',
    end: '9999-12-31',
    forcedYearStart: null,
    forcedYearEnd: null,
  };
}

/** _year_match (sequence_mixin.py:143-145). */
function yearMatch(formatValue: number, year: number): boolean {
  return formatValue === truncateYearToLength(year, String(formatValue).length);
}

/**
 * _sequence_matches_date (sequence_mixin.py:150-159): does the sequence date
 * part agree with the move date?
 */
export function sequenceMatchesDate(
  sequence: string | null | undefined,
  date: CalendarDate | null | undefined,
  fiscalYearEnd: FiscalYearEnd = {},
): boolean {
  if (!sequence || !date) {
    return true;
  }
  const { values } = getSequenceFormatParam(sequence);
  const reset = deduceSequenceNumberReset(sequence);
  const range = getSequenceDateRange(reset, date, fiscalYearEnd);
  const startYear = parseCalendarDate(range.start).year;
  const endYear = parseCalendarDate(range.end).year;
  const matchesYear =
    (!values.year || yearMatch(values.year, range.forcedYearStart ?? startYear)) &&
    (!values.year_end || yearMatch(values.year_end, range.forcedYearEnd ?? endYear));
  const matchesMonth = !values.month || values.month === parseCalendarDate(date).month;
  return matchesYear && matchesMonth;
}
