// Plain-value shapes of the Odoo records survey_crm reads. One interface per
// record: the caller loads the recordset and passes its fields here.
// Source: odoo-old/addons/survey_crm/models (pinned 67611077d3ee).

import type { AnswerValueFields, Id, QuestionType, SurveyType } from '@odoo/addon-survey';

/** survey.question fields the lead helpers read. */
export interface SurveyQuestionValues {
  readonly id: Id;
  readonly title: string;
  readonly questionType: QuestionType;
  readonly saveAsNickname: boolean;
  readonly validationEmail: boolean;
}

/** One survey.user_input.line with the fields the lead helpers read. */
export interface UserInputLineValues extends AnswerValueFields {
  readonly question: SurveyQuestionValues;
  readonly skipped: boolean;
  readonly matrixRowDisplayName: string | null;
  readonly suggestedAnswerId: Id | null;
  readonly suggestedAnswerDisplayName: string | null;
  readonly suggestedAnswerValueImageFilename: string | null;
  /** suggested_answer_id.generate_lead. */
  readonly suggestedAnswerGenerateLead: boolean;
}

/** survey.survey fields the lead helpers read. */
export interface SurveyValues {
  readonly id: Id;
  /** survey._name, "survey.survey". */
  readonly model: string;
  readonly surveyType: SurveyType | null;
}

/** One survey.user_input with the fields the lead helpers read. */
export interface UserInputValues {
  readonly id: Id;
  readonly survey: SurveyValues;
  readonly lines: readonly UserInputLineValues[];
  readonly partnerName: string | null;
  readonly partnerEmail: string | null;
  readonly partnerId: Id | null;
  readonly partnerActive: boolean;
  readonly isSessionAnswer: boolean;
  /** create_date, an ISO datetime. */
  readonly createDate: string;
}
