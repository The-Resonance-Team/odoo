// Pure ports of survey.survey navigation and conditional-question logic.
// Source: odoo-old/addons/survey/models/survey_survey.py (pinned 67611077d3ee)
//   _can_go_back                            :654-672
//   _get_pages_or_questions                 :707-721
//   _get_pages_and_questions_to_show        :723-750
//   _get_next_page_or_question             :752-815
//   _is_first_page_or_question             :817-826
//   _is_last_page_or_question              :828-853
//   _get_conditional_maps                  :898-911
// The ORM and recordsets stay in the caller: one record is one node, relations
// are ids and survey.question order is the caller's ordered list (sequence, id).

import type {
  AnswerState,
  QuestionsLayout,
  QuestionsSelection,
  QuestionType,
  SessionState,
} from './types';

/** One survey.question record, as a navigation node. */
export interface QuestionNode {
  readonly id: number;
  readonly sequence: number;
  readonly isPage: boolean;
  readonly questionType: QuestionType | null;
  /** `not is_html_empty(description)`; the HTML emptiness check is the caller's. */
  readonly hasDescription: boolean;
  readonly pageId: number | null;
  /** `triggering_answer_ids` ids. */
  readonly triggeringAnswerIds: readonly number[];
  /** `triggering_answer_ids.question_id` ids; they must be present in the survey list. */
  readonly triggeringQuestionIds: readonly number[];
  /** For pages: `page.question_ids` ids, in order; empty otherwise. */
  readonly questionIds: readonly number[];
}

function bySurveyOrder(left: QuestionNode, right: QuestionNode): number {
  return left.sequence - right.sequence || left.id - right.id;
}

export interface CanGoBackValues {
  readonly layout: QuestionsLayout;
  readonly usersCanGoBack: boolean;
  readonly answerState: AnswerState;
  readonly isSessionAnswer: boolean;
  readonly pageIds: readonly number[];
  readonly pageOrQuestionId: number;
  /** `answer.predefined_question_ids[:1].id`; null when empty. */
  readonly firstPredefinedQuestionId: number | null;
}

/**
 * `_can_go_back` (survey_survey.py:654-672): no going back on one-page
 * surveys, when disabled, outside an in-progress non-session answer, on the
 * first section, or from the first predefined question.
 */
export function canGoBack(values: CanGoBackValues): boolean {
  if (values.layout === 'one_page' || !values.usersCanGoBack) {
    return false;
  }
  if (values.answerState !== 'in_progress' || values.isSessionAnswer) {
    return false;
  }
  if (values.pageIds.length > 0 && values.pageOrQuestionId === values.pageIds[0]) {
    return false;
  }
  return (
    values.layout === 'page_per_section' ||
    values.pageOrQuestionId !== values.firstPredefinedQuestionId
  );
}

export interface PagesOrQuestionsValues {
  readonly layout: QuestionsLayout;
  readonly questionsSelection: QuestionsSelection;
  readonly sessionState: SessionState;
  /** answer.predefined_question_ids. */
  readonly predefinedQuestionIds: readonly number[];
  /** survey.page_ids. */
  readonly pageIds: readonly number[];
  /** `_get_pages_and_questions_to_show` result. */
  readonly pagesAndQuestionsToShow: readonly number[];
}

/**
 * `_get_pages_or_questions` (survey_survey.py:707-721): sections for the
 * section layout, the randomized predefined questions for a random survey
 * without a session, otherwise the valid pages and questions. The one-page
 * layout shows nothing here (it shows all questions).
 */
export function getPagesOrQuestions(values: PagesOrQuestionsValues): number[] {
  if (values.layout === 'page_per_section') {
    return [...values.pageIds];
  }
  if (values.layout === 'page_per_question') {
    if (values.questionsSelection === 'random' && !values.sessionState) {
      return [...values.predefinedQuestionIds];
    }
    return [...values.pagesAndQuestionsToShow];
  }
  return [];
}

/**
 * `_get_pages_and_questions_to_show` (survey_survey.py:723-750): pages
 * without a description are dropped, and so is a conditional question whose
 * triggers are all invalid (a page, a non-choice type, misplaced, or itself
 * invalid). Triggers must be found in the survey list.
 */
export function getPagesAndQuestionsToShow(questionAndPageIds: readonly QuestionNode[]): number[] {
  const byId = new Map(questionAndPageIds.map((node) => [node.id, node]));
  const candidates = questionAndPageIds.filter((node) => !node.isPage || node.hasDescription);
  const invalid = new Set<number>();
  const conditional = candidates
    .filter((node) => node.triggeringAnswerIds.length > 0)
    .sort(bySurveyOrder);
  for (const question of conditional) {
    let hasValidTrigger = false;
    for (const triggerId of question.triggeringQuestionIds) {
      const trigger = byId.get(triggerId);
      if (
        trigger &&
        !invalid.has(trigger.id) &&
        !trigger.isPage &&
        (trigger.questionType === 'simple_choice' || trigger.questionType === 'multiple_choice') &&
        (trigger.sequence < question.sequence ||
          (trigger.sequence === question.sequence && trigger.id < question.id))
      ) {
        hasValidTrigger = true;
        break;
      }
    }
    if (!hasValidTrigger) {
      invalid.add(question.id);
    }
  }
  return candidates.filter((node) => !invalid.has(node.id)).map((node) => node.id);
}

export interface NextPageOrQuestionValues {
  readonly layout: QuestionsLayout;
  /** `_get_pages_or_questions` result, in order. */
  readonly pagesOrQuestions: readonly QuestionNode[];
  /** The current page or question id; 0 means "nothing shown yet". */
  readonly currentId: number;
  readonly goBack: boolean;
  readonly inactiveQuestionIds: ReadonlySet<number>;
}

/**
 * `_get_next_page_or_question` (survey_survey.py:752-815): walk the ordered
 * list forward or backward, skipping inactive questions and empty sections
 * without a description. Returns null at either end (Odoo returns an empty
 * recordset).
 */
export function getNextPageOrQuestion(values: NextPageOrQuestionValues): number | null {
  const pages = values.pagesOrQuestions;
  if (!values.goBack) {
    if (pages.length === 0) {
      return null;
    }
    if (values.currentId === 0) {
      return pages[0].id;
    }
  }
  const currentIndex = pages.findIndex((node) => node.id === values.currentId);
  if (currentIndex < 0) {
    return null;
  }
  if (
    (values.goBack && currentIndex === 0) ||
    (!values.goBack && currentIndex === pages.length - 1)
  ) {
    return null;
  }
  const candidates = (values.goBack ? pages.slice(0, currentIndex) : pages.slice(currentIndex + 1))
    .slice()
    .sort((left, right) =>
      values.goBack ? -bySurveyOrder(left, right) : bySurveyOrder(left, right),
    );
  if (values.layout === 'page_per_question') {
    for (const question of candidates) {
      if (question.isPage) {
        const containsActive = question.questionIds.some(
          (id) => !values.inactiveQuestionIds.has(id),
        );
        const isDescriptionSection = question.questionIds.length === 0 && question.hasDescription;
        if (containsActive || isDescriptionSection) {
          return question.id;
        }
      } else if (!values.inactiveQuestionIds.has(question.id)) {
        return question.id;
      }
    }
  } else if (values.layout === 'page_per_section') {
    for (const section of candidates) {
      const containsActive = section.questionIds.some((id) => !values.inactiveQuestionIds.has(id));
      const isDescriptionSection = section.questionIds.length === 0 && section.hasDescription;
      if (containsActive || isDescriptionSection) {
        return section.id;
      }
    }
  }
  return null;
}

export interface FirstPageOrQuestionValues {
  readonly pageIds: readonly number[];
  readonly questionIds: readonly number[];
  readonly firstPageHasDescription: boolean;
  readonly pageOrQuestionId: number;
}

/** `_is_first_page_or_question` (survey_survey.py:817-826). */
export function isFirstPageOrQuestion(values: FirstPageOrQuestionValues): boolean {
  if (values.firstPageHasDescription) {
    return values.pageIds.length > 0 && values.pageOrQuestionId === values.pageIds[0];
  }
  return values.questionIds.length > 0 && values.pageOrQuestionId === values.questionIds[0];
}

export interface LastPageOrQuestionValues {
  readonly layout: QuestionsLayout;
  readonly pagesOrQuestions: readonly QuestionNode[];
  readonly currentId: number;
  readonly inactiveQuestionIds: ReadonlySet<number>;
}

/**
 * `_is_last_page_or_question` (survey_survey.py:828-853): true when nothing
 * after the current one can be shown (a one-page survey is always last, as is
 * a list whose following questions are all inactive or in inactive sections).
 */
export function isLastPageOrQuestion(values: LastPageOrQuestionValues): boolean {
  if (values.layout === 'one_page') {
    return true;
  }
  const currentIndex = values.pagesOrQuestions.findIndex((node) => node.id === values.currentId);
  if (currentIndex < 0) {
    return true;
  }
  const candidates = values.pagesOrQuestions.slice(currentIndex + 1);
  if (candidates.length === 0) {
    return true;
  }
  if (values.layout === 'page_per_question') {
    return !candidates.some((node) => !values.inactiveQuestionIds.has(node.id));
  }
  if (values.layout === 'page_per_section') {
    return !candidates.some((section) =>
      section.questionIds.some((id) => !values.inactiveQuestionIds.has(id)),
    );
  }
  return true;
}

export interface ConditionalMaps {
  readonly triggeringAnswersByQuestion: Map<number, number[]>;
  readonly triggeredQuestionsByAnswer: Map<number, number[]>;
}

/**
 * `_get_conditional_maps` (survey_survey.py:898-911): question -> its
 * triggering answers and answer -> the questions it triggers.
 */
export function getConditionalMaps(
  questions: readonly { readonly id: number; readonly triggeringAnswerIds: readonly number[] }[],
): ConditionalMaps {
  const triggeringAnswersByQuestion = new Map<number, number[]>();
  const triggeredQuestionsByAnswer = new Map<number, number[]>();
  for (const question of questions) {
    const answers = triggeringAnswersByQuestion.get(question.id) ?? [];
    for (const answerId of question.triggeringAnswerIds) {
      if (!answers.includes(answerId)) {
        answers.push(answerId);
      }
      const triggered = triggeredQuestionsByAnswer.get(answerId) ?? [];
      if (!triggered.includes(question.id)) {
        triggered.push(question.id);
      }
      triggeredQuestionsByAnswer.set(answerId, triggered);
    }
    triggeringAnswersByQuestion.set(question.id, answers);
  }
  return { triggeringAnswersByQuestion, triggeredQuestionsByAnswer };
}
