// Shared survey selections. Odoo's `False` for an unset selection is `null`.
// Source: odoo-old/addons/survey/models (pinned 67611077d3ee).

/** A database id. Odoo ids are integers; the rewrite uses bigint in storage. */
export type Id = number;

/** survey_type selection (survey_survey.py:52-58). */
export type SurveyType = 'survey' | 'live_session' | 'assessment' | 'custom';

/** questions_layout selection (survey_survey.py:92-96). */
export type QuestionsLayout = 'page_per_question' | 'page_per_section' | 'one_page';

/** questions_selection selection (survey_survey.py:97-102). */
export type QuestionsSelection = 'all' | 'random';

/** progression_mode selection (survey_survey.py:103-107). */
export type ProgressionMode = 'percent' | 'number';

/** scoring_type selection (survey_survey.py:136-142). */
export type ScoringType =
  | 'no_scoring'
  | 'scoring_with_answers_after_page'
  | 'scoring_with_answers'
  | 'scoring_without_answers';

/** question_type selection (survey_question.py:104-113). */
export type QuestionType =
  | 'simple_choice'
  | 'multiple_choice'
  | 'text_box'
  | 'char_box'
  | 'numerical_box'
  | 'scale'
  | 'date'
  | 'datetime'
  | 'matrix';

/** survey.user_input.line answer_type selection (survey_user_input.py:731-739). */
export type AnswerType =
  | 'text_box'
  | 'char_box'
  | 'numerical_box'
  | 'scale'
  | 'date'
  | 'datetime'
  | 'suggestion';

/** The four buckets of survey.user_input._prepare_statistics. */
export type AnswerResult = 'correct' | 'partial' | 'incorrect' | 'skipped';

/** session_state selection (survey_survey.py:164-167). */
export type SessionState = 'ready' | 'in_progress' | null;

/** survey.user_input state (survey_user_input.py). */
export type AnswerState = 'new' | 'in_progress' | 'done';

/** access_mode selection in the survey model (survey_survey.py:112-116). */
export type AccessMode = 'public' | 'token';
