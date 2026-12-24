// Survey template defaults of survey_crm:
//   models/templates/survey_survey.py:8-17   get_survey_templates_data
//   models/templates/survey_survey.py:19-22  _get_survey_template_values
//   models/templates/survey_survey.py:24-95  _prepare_lead_qualification_template_values
// Source: odoo-old/addons/survey_crm/models/templates (pinned 67611077d3ee).
// The (0, 0, values) ORM commands wrapping question_and_page_ids are the
// caller's; the template content below is the pure default data.

import type {
  Id,
  ProgressionMode,
  QuestionType,
  QuestionsLayout,
  SurveyType,
} from '@odoo/addon-survey';

export const LEAD_QUALIFICATION_TEMPLATE_KEY = 'lead_qualification';

export interface SurveyTemplateData {
  readonly description: string;
  readonly icon: string;
  readonly templateKey: string;
  readonly title: string;
}

/** The helper-screen entry for the Lead Qualification template. */
export const LEAD_QUALIFICATION_TEMPLATE_DATA: SurveyTemplateData = {
  description: 'Create leads when key answers are chosen',
  icon: '/survey_crm/static/src/img/survey_sample_lead_qualification.svg',
  templateKey: LEAD_QUALIFICATION_TEMPLATE_KEY,
  title: 'Lead Qualification',
};

/** `get_survey_templates_data`: the parent data plus the lead qualification entry. */
export function mergeSurveyTemplatesData(
  base: Readonly<Record<string, SurveyTemplateData>>,
): Record<string, SurveyTemplateData> {
  return { ...base, [LEAD_QUALIFICATION_TEMPLATE_KEY]: LEAD_QUALIFICATION_TEMPLATE_DATA };
}

/** `_get_survey_template_values` dispatch: the lead qualification key. */
export function isLeadQualificationTemplate(templateKey: string): boolean {
  return templateKey === LEAD_QUALIFICATION_TEMPLATE_KEY;
}

export interface TemplateSuggestedAnswer {
  readonly value: string;
  readonly generateLead: boolean;
}

export interface TemplateQuestion {
  readonly title: string;
  readonly questionType: QuestionType;
  readonly constrMandatory: boolean;
  readonly validationEmail?: boolean;
  readonly saveAsEmail?: boolean;
  readonly suggestedAnswers?: readonly TemplateSuggestedAnswer[];
}

export interface LeadQualificationTemplateValues {
  readonly surveyType: SurveyType;
  readonly title: string;
  readonly teamId: Id | null;
  readonly descriptionDone: string;
  readonly progressionMode: ProgressionMode;
  readonly questionsLayout: QuestionsLayout;
  readonly questions: readonly TemplateQuestion[];
}

/**
 * The values of the Lead Qualification template: one basic email question,
 * then three choice questions whose lead-generating answers are flagged. The
 * team comes from the caller's `default_team_id` context.
 */
export function prepareLeadQualificationTemplateValues(
  defaultTeamId: Id | null,
): LeadQualificationTemplateValues {
  return {
    surveyType: 'survey',
    title: 'Getting to know you',
    teamId: defaultTeamId,
    descriptionDone: 'Thanks for answering!',
    progressionMode: 'number',
    questionsLayout: 'page_per_question',
    questions: [
      {
        title: "Let's start with a basic question. What's your email address?",
        questionType: 'char_box',
        constrMandatory: true,
        validationEmail: true,
        saveAsEmail: true,
      },
      {
        title: 'What is the size of your company?',
        questionType: 'simple_choice',
        constrMandatory: true,
        suggestedAnswers: [
          { value: '1-10 employees', generateLead: false },
          { value: '11-100 employees', generateLead: true },
          { value: '100+ employees', generateLead: false },
        ],
      },
      {
        title: 'Which of the following best describes your main goal?',
        questionType: 'simple_choice',
        constrMandatory: true,
        suggestedAnswers: [
          { value: 'Improving efficiency', generateLead: true },
          { value: 'Reducing costs', generateLead: false },
          { value: 'Expanding sales', generateLead: true },
        ],
      },
      {
        title: 'Who will make the final decision on this purchase?',
        questionType: 'simple_choice',
        constrMandatory: true,
        suggestedAnswers: [
          { value: 'Me', generateLead: true },
          { value: 'My Manager/Executive', generateLead: true },
          { value: 'A team/committee', generateLead: false },
        ],
      },
    ],
  };
}
