// Pure ports of the website_event_crm extensions of event.registration.
// Source: odoo-old/addons/website_event_crm/models/event_registration.py
// (pinned 67611077d3ee):
//   _get_lead_description_registration :11-22
//   _get_lead_description_fields     :24-27
//   _get_lead_values                 :29-36
// The ORM fields (registration answers, the visitor record, the crm.lead
// write) stay in the caller; event_crm's super values are inputs here.

import type { QuestionType } from '@odoo/addon-event';

import { Markup } from './markup';

export interface RegistrationAnswer {
  /** `answer.question_id.question_type`. */
  readonly questionType: QuestionType;
  /** `answer.question_id.title`. */
  readonly questionTitle: string;
  /** `answer.value_answer_id.name`, read for a simple choice. */
  readonly valueAnswerName: string | null;
  /** `answer.value_text_box`, read for every other question type. */
  readonly valueTextBox: string;
}

/** `registration_answer_ids` is appended to the event_crm description fields. */
export const REGISTRATION_ANSWER_FIELDS = ['registration_answer_ids'] as const;

/**
 * `_get_lead_description_registration` (event_registration.py:11-22): the
 * event_crm registration line, then a Questions block:
 *
 *     <base>Questions<br/>  - <title><br/>    <value line 1><br/>    <value line 2>
 *
 * A simple choice uses the answer name, every other type the text box; each
 * value line is indented by four spaces. Interpolated strings are HTML-escaped
 * like markupsafe: the base line, the joined answers and the answer values are
 * already Markup, the title and the label are escaped.
 */
export function extendLeadDescriptionRegistration(
  baseDescription: string,
  answers: readonly RegistrationAnswer[],
): string {
  if (answers.length === 0) {
    return baseDescription;
  }

  const answerDescriptions = answers.map((answer) => {
    const rawValue =
      answer.questionType === 'simple_choice'
        ? (answer.valueAnswerName ?? 'False')
        : answer.valueTextBox;
    const value = new Markup('<br/>').join(rawValue.split('\n').map((line) => `    ${line}`));
    return new Markup('  - %s<br/>%s').format(answer.questionTitle, value);
  });

  return new Markup('%s%s<br/>%s')
    .format(new Markup(baseDescription), 'Questions', new Markup('<br/>').join(answerDescriptions))
    .toString();
}

/**
 * `_get_lead_description_fields` (event_registration.py:24-27): the event_crm
 * fields plus `registration_answer_ids`, in that order.
 */
export function extendLeadDescriptionFields(baseFields: readonly string[]): string[] {
  return [...baseFields, ...REGISTRATION_ANSWER_FIELDS];
}

export interface LeadVisitor {
  readonly id: bigint;
  /** `visitor.lang_id`; null when the visitor has no language. */
  readonly langId: bigint | null;
}

export interface LeadValuesWithVisitor {
  /** `visitor_ids`, normalized to the id list of Odoo's many2many write. */
  readonly visitorIds?: readonly bigint[];
  readonly langId?: bigint;
}

/**
 * `_get_lead_values` (event_registration.py:29-36): the event_crm lead values
 * plus the registration visitor (`visitor_ids`) and, when the visitor has one,
 * its language (`lang_id`). Odoo mutates the super dictionary; this returns a
 * copy.
 */
export function extendLeadValues<T extends Record<string, unknown>>(
  baseValues: T,
  visitor: LeadVisitor | null,
): T & LeadValuesWithVisitor {
  const leadValues: Record<string, unknown> = { ...baseValues };
  if (visitor) {
    leadValues.visitorIds = [visitor.id];
    if (visitor.langId) {
      leadValues.langId = visitor.langId;
    }
  }
  return leadValues as T & LeadValuesWithVisitor;
}
