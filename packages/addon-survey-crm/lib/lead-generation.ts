// Lead-generation computes of survey_crm:
//   survey_question.py:12-16  _compute_generate_lead (survey.question)
//   survey_survey.py:15-19    _compute_generate_lead (survey.survey)
//   survey_survey.py:21-28    _compute_lead_count
// Source: odoo-old/addons/survey_crm/models (pinned 67611077d3ee).
// The ORM reads (question_ids, suggested_answer_ids, read_group) are the
// caller's: it passes the boolean flags in record order.

import type { Id, QuestionType, SurveyType } from '@odoo/addon-survey';

/** question_type values that can generate a lead (survey_question.py:15). */
export const LEAD_GENERATING_QUESTION_TYPES: readonly QuestionType[] = [
  'simple_choice',
  'multiple_choice',
  'matrix',
];

/** survey_type values that can generate a lead (survey_survey.py:18). */
export const LEAD_GENERATING_SURVEY_TYPES: readonly SurveyType[] = [
  'survey',
  'live_session',
  'custom',
];

/** True when the question type is one of the lead-generating types. */
export function isLeadGeneratingQuestionType(questionType: QuestionType | null): boolean {
  return questionType !== null && LEAD_GENERATING_QUESTION_TYPES.includes(questionType);
}

/** True when the survey type is one of the lead-generating types. */
export function isLeadGeneratingSurveyType(surveyType: SurveyType | null): boolean {
  return surveyType !== null && LEAD_GENERATING_SURVEY_TYPES.includes(surveyType);
}

export interface QuestionLeadGenerationValues {
  readonly questionType: QuestionType | null;
  /** suggested_answer_ids.generate_lead, in record order. */
  readonly suggestedAnswersGenerateLead: readonly boolean[];
}

/**
 * `_compute_generate_lead` of survey.question: a choice or matrix question
 * with at least one lead-generating suggested answer.
 */
export function computeQuestionGenerateLead(values: QuestionLeadGenerationValues): boolean {
  return (
    isLeadGeneratingQuestionType(values.questionType) &&
    values.suggestedAnswersGenerateLead.some(Boolean)
  );
}

export interface SurveyLeadGenerationValues {
  readonly surveyType: SurveyType | null;
  /** question_ids.generate_lead, in record order. */
  readonly questionsGenerateLead: readonly boolean[];
}

/**
 * `_compute_generate_lead` of survey.survey: a survey, live session or
 * custom survey with at least one lead-generating question.
 */
export function computeSurveyGenerateLead(values: SurveyLeadGenerationValues): boolean {
  return (
    isLeadGeneratingSurveyType(values.surveyType) && values.questionsGenerateLead.some(Boolean)
  );
}

export interface SurveyReference {
  /** survey._name. */
  readonly model: string;
  readonly id: Id;
}

/** Odoo's polymorphic reference string, "model,id". */
export function surveyUtmReference(survey: SurveyReference): string {
  return `${survey.model},${survey.id}`;
}

export interface LeadCountGroup {
  /** crm.lead.utm_reference. */
  readonly utmReference: string;
  readonly count: number;
}

/**
 * `_compute_lead_count`: the read_group rows keyed by utm_reference, with 0
 * for a survey no lead references. A duplicated reference keeps the last row,
 * as Python's dict(rows) does.
 */
export function computeLeadCount(
  groups: readonly LeadCountGroup[],
  surveys: readonly SurveyReference[],
): number[] {
  const countByReference = new Map<string, number>();
  for (const group of groups) {
    countByReference.set(group.utmReference, group.count);
  }
  return surveys.map((survey) => countByReference.get(surveyUtmReference(survey)) ?? 0);
}
