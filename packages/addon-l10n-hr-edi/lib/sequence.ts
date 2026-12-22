// Pure port of the Croatian invoice-number format of Odoo 20.
// Source: odoo-old/addons/l10n_hr_edi/models/sequence_mixin.py
//   HR_FORMAT_STR                     :24
//   HR_REGEX_STR                      :25
//   _get_sequence_format_param        :32-104
//   _deduce_sequence_number_reset     :107-118
//
// Odoo reads the company, the journal and the move from the ORM. Here they are
// plain values: the caller passes the journal fields and the current year in
// the Europe/Zagreb timezone. Logging side effects are not ported; errors are
// thrown as HrSequenceError with Odoo's English message.

import type { MoveType, SequenceNumberReset } from '@odoo/addon-account';

import { HrSequenceError } from './errors';

/** HR_FORMAT_STR (sequence_mixin.py:24). */
export const HR_SEQUENCE_FORMAT =
  '{code}-{year:0{year_length}d}-{seq:0{seq_length}d}/{premises_label}/{device_label}';

/** HR_REGEX_STR (sequence_mixin.py:25). */
export const HR_SEQUENCE_PATTERN =
  /^(?<code>.*?)-(?<year>\d{4})-(?<seq>\d+)\/(?<premises_label>[^/]+)\/(?<device_label>[^/]+)$/;

/** The account.journal fields the format reads (sequence_mixin.py:44-49). */
export interface HrSequenceJournalRef {
  readonly code: string;
  readonly refundSequence?: boolean;
  readonly premisesLabel?: string | null;
  readonly deviceLabel?: string | null;
  readonly premisesLabelRefund?: string | null;
  readonly deviceLabelRefund?: string | null;
}

export interface HrSequenceFormatInput {
  /** self.env.company.country_code == 'HR'. */
  readonly isHrCompany: boolean;
  /** self.is_sale_document(). */
  readonly isSaleDocument: boolean;
  /** The previous sequence name. */
  readonly previous: string;
  readonly moveType: MoveType;
  readonly journal?: HrSequenceJournalRef | null;
  /** datetime.now(Europe/Zagreb).year at the caller. */
  readonly currentYear: number;
}

/** The format values Odoo formats with HR_FORMAT_STR (sequence_mixin.py:58-101). */
export interface HrSequenceFormatValues {
  code: string;
  year: number;
  seq: number;
  premises_label: string;
  device_label: string;
  seq_length: number;
  year_length: number;
  year_end_length: number;
  month: number;
  year_end?: number;
}

export interface HrSequenceFormatResult {
  readonly format: string;
  readonly values: HrSequenceFormatValues;
}

/**
 * _get_sequence_format_param (sequence_mixin.py:32-104): for a Croatian sales
 * document, build the fiscal name format from the journal's premises and
 * device labels, reusing the year and sequence of a previous name that
 * matches, and starting at sequence 1 of the current year otherwise.
 * Returns undefined when the base sequence mixin owns the format.
 */
export function getHrSequenceFormatParam(
  input: HrSequenceFormatInput,
): HrSequenceFormatResult | undefined {
  if (!input.isHrCompany || !input.isSaleDocument) {
    return undefined;
  }
  const journal = input.journal;
  if (!journal) {
    throw new HrSequenceError('Journal is not set for this invoice.');
  }
  const useRefundLabels = input.moveType === 'out_refund' && Boolean(journal.refundSequence);
  const premisesLabel = useRefundLabels ? journal.premisesLabelRefund : journal.premisesLabel;
  const deviceLabel = useRefundLabels ? journal.deviceLabelRefund : journal.deviceLabel;
  if (!premisesLabel) {
    throw new HrSequenceError('Business premises label is not set on the journal.');
  }
  if (!deviceLabel) {
    throw new HrSequenceError('Issuing device label is not set on the journal.');
  }

  const values: HrSequenceFormatValues = {
    code: journal.code,
    year: input.currentYear,
    seq: 1,
    premises_label: premisesLabel,
    device_label: deviceLabel,
    seq_length: 4,
    year_length: 4,
    year_end_length: 0,
    month: 0,
  };

  const match = HR_SEQUENCE_PATTERN.exec(input.previous);
  if (!match?.groups) {
    return { format: HR_SEQUENCE_FORMAT, values };
  }

  const groups = match.groups;
  const seq = Number.parseInt(groups.seq ?? '0', 10);
  if (Number.isNaN(seq)) {
    throw new HrSequenceError('Invalid sequence number format.');
  }
  const year = Number.parseInt(groups.year ?? '0', 10);
  if (Number.isNaN(year)) {
    throw new HrSequenceError('Invalid year format.');
  }
  const yearEnd = 'year_end' in groups ? Number.parseInt(groups.year_end ?? '0', 10) : 0;
  return {
    format: HR_SEQUENCE_FORMAT,
    values: {
      code: journal.code,
      year,
      seq,
      premises_label: premisesLabel,
      device_label: deviceLabel,
      seq_length: 4,
      year_length: String(year).length,
      year_end_length: String(yearEnd).length,
      month: 0,
      year_end: yearEnd,
    },
  };
}

export interface HrSequenceResetInput {
  readonly isHrCompany: boolean;
  readonly isSaleDocument: boolean;
  /** The sequence name being used as a reference. */
  readonly name?: string | null;
}

/**
 * _deduce_sequence_number_reset (sequence_mixin.py:107-118): a name in the
 * Croatian fiscal format resets the sequence yearly. Returns undefined when
 * the base sequence mixin owns the decision.
 */
export function deduceHrSequenceNumberReset(
  input: HrSequenceResetInput,
): SequenceNumberReset | undefined {
  if (!input.isHrCompany || !input.isSaleDocument) {
    return undefined;
  }
  if (HR_SEQUENCE_PATTERN.test(input.name ?? '')) {
    return 'year';
  }
  return undefined;
}
