// Pure port of survey.user_input.line._compute_display_name.
// Source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _compute_display_name :756-783
// The write of the computed field and the translation of 'Skipped' stay in
// the caller.

import type { AnswerType } from './types';
import { contextTimestamp, formatCalendarDate, formatNaiveDatetime } from './dates';
import { shorten } from './textwrap';

export interface LineDisplayNameInput {
  readonly answerType: AnswerType | null;
  readonly valueCharBox: string | null;
  readonly valueTextBox: string | null;
  readonly valueNumericalBox: number | null;
  readonly valueScale: number | null;
  /** A calendar date carried in a Date. */
  readonly valueDate: Date | null;
  /** A naive-UTC datetime. */
  readonly valueDatetime: Date | null;
  readonly suggestedAnswerValue: string | null;
  readonly matrixRowId: number | null;
  readonly matrixRowValue: string | null;
  /** res.users.tz, for the datetime context conversion. */
  readonly timeZone: string;
}

/** str(float) for the values a survey line stores: an integral float keeps '.0'. */
function pythonFloatString(value: number): string {
  if (Number.isInteger(value) && Math.abs(value) < 1e16) {
    return `${value}.0`;
  }
  return String(value);
}

/**
 * _compute_display_name (:756-783): the answer label by type, a shortened free
 * text, the context-converted datetime, and 'Skipped' when empty.
 */
export function computeLineDisplayName(input: LineDisplayNameInput): string {
  let displayName: string | null = null;
  switch (input.answerType) {
    case 'char_box':
      displayName = input.valueCharBox;
      break;
    case 'text_box':
      displayName = input.valueTextBox ? shorten(input.valueTextBox, 50, ' [...]') : null;
      break;
    case 'numerical_box':
      displayName =
        input.valueNumericalBox === null ? null : pythonFloatString(input.valueNumericalBox);
      break;
    case 'date':
      displayName = input.valueDate ? formatCalendarDate(input.valueDate) : null;
      break;
    case 'datetime':
      displayName = input.valueDatetime
        ? formatNaiveDatetime(contextTimestamp(input.valueDatetime, input.timeZone))
        : null;
      break;
    case 'scale':
      displayName = input.valueScale === null ? null : String(input.valueScale);
      break;
    case 'suggestion':
      if (input.matrixRowId) {
        displayName = `${input.suggestedAnswerValue ?? 'False'}: ${input.matrixRowValue ?? 'False'}`;
      } else {
        displayName = input.suggestedAnswerValue;
      }
      break;
    default:
      displayName = null;
  }
  return displayName ? displayName : 'Skipped';
}
