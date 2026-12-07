// Pure port of Odoo 20 account.move starting-sequence selection.
// Sources:
//   odoo-old/addons/account/models/account_move.py:4410-4481
//   odoo-old/addons/account/models/sequence_mixin.py:451-476
// The database lookup (_get_last_sequence) and locked increment stay with the
// caller.

import { type CalendarDate, getFiscalYear, parseCalendarDate } from './calendar-date';
import { isRefund } from './move-type';
import {
  compileSequenceRegexes,
  deduceSequenceNumberReset,
  getSequenceFormatParam,
  type SequenceFormatParam,
  truncateYearToLength,
} from './sequence-format';
import { type FiscalYearEnd, getSequenceDateRange } from './sequence-date';

export interface SequenceContext extends FiscalYearEnd {
  readonly journalCode: string;
  readonly journalType: string;
  readonly date: CalendarDate;
  readonly invoiceDate?: CalendarDate | null;
  readonly today: CalendarDate;
  readonly moveType: string;
  readonly refundSequence?: boolean;
  readonly paymentSequence?: boolean;
  readonly isSelfBilling?: boolean;
  readonly partnerId?: bigint | null;
  readonly commercialPartnerId?: bigint | null;
  readonly originPaymentId?: bigint | null;
  readonly isPayment?: boolean;
  readonly sequenceOverrideRegex?: string | null;
}

interface SequenceDateInfo {
  readonly yearPart: string;
  readonly moveDate: CalendarDate;
  readonly isStaggeredYear: boolean;
}

/** _get_sequence_date_info (account_move.py:4433-4445). */
function getSequenceDateInfo(context: SequenceContext): SequenceDateInfo {
  const moveDate = context.date || context.invoiceDate || context.today;
  const { year } = parseCalendarDate(moveDate);
  const fiscal = getFiscalYear(
    context.date,
    context.fiscalYearEndDay ?? 31,
    context.fiscalYearEndMonth ?? 12,
  );
  const isStaggeredYear =
    parseCalendarDate(fiscal.dateFrom).year !== parseCalendarDate(fiscal.dateTo).year;
  const twoDigits = (value: number): string => String(value % 100).padStart(2, '0');
  return {
    moveDate,
    isStaggeredYear,
    yearPart: isStaggeredYear
      ? `${twoDigits(parseCalendarDate(fiscal.dateFrom).year)}-${twoDigits(parseCalendarDate(fiscal.dateTo).year)}`
      : String(year).padStart(4, '0'),
  };
}

/**
 * _get_starting_sequence (account_move.py:4410-4445): the first sequence of a
 * journal period, before Odoo increments it.
 */
export function getStartingSequence(context: SequenceContext): string {
  const { yearPart, moveDate, isStaggeredYear } = getSequenceDateInfo(context);
  let startingSequence: string;
  if (['sale', 'bank', 'cash', 'credit'].includes(context.journalType)) {
    startingSequence = `${context.journalCode}/${yearPart}/${isStaggeredYear ? '0000' : '00000'}`;
  } else if (context.isSelfBilling) {
    const partnerIdentifier =
      context.partnerId != null ? String(context.commercialPartnerId ?? 'None') : '[Partner id]';
    startingSequence = `${context.journalCode}${partnerIdentifier.padStart(5, '0')}/${yearPart}/${String(
      parseCalendarDate(moveDate).month,
    ).padStart(2, '0')}/0000`;
  } else {
    startingSequence = `${context.journalCode}/${yearPart}/${String(
      parseCalendarDate(moveDate).month,
    ).padStart(2, '0')}/0000`;
  }
  if (context.refundSequence && isRefund(context.moveType)) {
    startingSequence = `R${startingSequence}`;
  }
  if ((context.paymentSequence && context.originPaymentId) || context.isPayment) {
    startingSequence = `P${startingSequence}`;
  }
  return startingSequence;
}

export interface NextSequenceFormatInput extends SequenceContext {
  /** _get_last_sequence() (not relaxed), or null when there is none. */
  readonly lastSequence?: string | null;
  /** _get_last_sequence(relaxed=True), or null when there is none. */
  readonly relaxedLastSequence?: string | null;
}

/**
 * _get_next_sequence_format (sequence_mixin.py:451-476): the format of the
 * next sequence and its values, with seq left at the last used number.
 */
export function getNextSequenceFormat(input: NextSequenceFormatInput): SequenceFormatParam {
  const regexes = compileSequenceRegexes(input.sequenceOverrideRegex ?? null);
  const isNew = !input.lastSequence;
  const lastSequence = isNew
    ? input.relaxedLastSequence || getStartingSequence(input)
    : (input.lastSequence as string);
  const { format, values } = getSequenceFormatParam(lastSequence, regexes);
  if (isNew) {
    const reset = deduceSequenceNumberReset(lastSequence, regexes);
    const range = getSequenceDateRange(reset, input.date, input);
    values.seq = 0;
    values.year = truncateYearToLength(
      range.forcedYearStart ?? parseCalendarDate(range.start).year,
      values.year_length,
    );
    values.year_end = truncateYearToLength(
      range.forcedYearEnd ?? parseCalendarDate(range.end).year,
      values.year_end_length,
    );
    values.month = parseCalendarDate(input.date).month;
  }
  return { format, values };
}
