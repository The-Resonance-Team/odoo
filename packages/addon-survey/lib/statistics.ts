// Pure port of survey.user_input._prepare_statistics.
// Source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _prepare_statistics                    :389-489
//   _multiple_choice_question_answer_result :491-501
//   _simple_choice_question_answer_result   :503-512
//   _simple_question_answer_result         :514-524
// One user input is one call here; the caller loops over the recordset. The
// English source labels are returned untranslated.

import type { AnswerType } from './types';

export interface StatisticSuggestedAnswer {
  readonly id: number;
  readonly isCorrect: boolean;
  readonly answerScore: number;
}

export interface StatisticQuestion {
  readonly id: number;
  readonly questionType: string;
  readonly isScoredQuestion: boolean;
  /** page_id.title; null when the section has no title. */
  readonly pageTitle: string | null;
  readonly commentCountAsAnswer: boolean;
  readonly suggestedAnswers: readonly StatisticSuggestedAnswer[];
}

export interface StatisticLine {
  readonly questionId: number;
  readonly answerType: AnswerType | null;
  readonly suggestedAnswerId: number | null;
  readonly skipped: boolean;
  readonly answerIsCorrect: boolean;
}

export interface StatisticsInput {
  /** survey.user_input.predefined_question_ids. */
  readonly predefinedQuestions: readonly StatisticQuestion[];
  /** survey.user_input.line rows of this input. */
  readonly lines: readonly StatisticLine[];
}

export interface SectionCounts {
  readonly questionCount: number;
  readonly correct: number;
  readonly partial: number;
  readonly incorrect: number;
  readonly skipped: number;
}

export interface StatisticsTotal {
  readonly text: string;
  readonly count: number;
}

export interface StatisticsResult {
  readonly bySection: Record<string, SectionCounts>;
  readonly totals: readonly StatisticsTotal[];
}

type AnswerResult = 'correct' | 'partial' | 'incorrect' | 'skipped';

function multipleChoiceAnswerResult(
  lines: readonly StatisticLine[],
  correctSuggestedIds: readonly number[],
): AnswerResult {
  // Odoo recordsets compare as sets, up to reordering (models.py:6123-6138).
  const correctLineIds = new Set(
    lines
      .filter((line) => line.answerIsCorrect && !line.skipped)
      .map((line) => line.suggestedAnswerId)
      .filter((id): id is number => id !== null),
  );
  const hasIncorrect = lines.some((line) => !line.answerIsCorrect && !line.skipped);
  const correctSet = new Set(correctSuggestedIds);
  const isSubset = [...correctLineIds].every((id) => correctSet.has(id));
  if (correctSet.size > 0 && correctLineIds.size === correctSet.size && isSubset) {
    return 'correct';
  }
  if (correctLineIds.size > 0 && isSubset && correctLineIds.size < correctSet.size) {
    return 'partial';
  }
  if (correctLineIds.size === 0 && hasIncorrect) {
    return 'incorrect';
  }
  return 'skipped';
}

function simpleChoiceAnswerResult(
  line: StatisticLine,
  correctSuggestedIds: readonly number[],
  incorrectScoredIds: readonly number[],
): AnswerResult {
  const userAnswer = line.skipped ? null : line.suggestedAnswerId;
  if (userAnswer !== null && correctSuggestedIds.includes(userAnswer)) {
    return 'correct';
  }
  if (userAnswer !== null && incorrectScoredIds.includes(userAnswer)) {
    return 'partial';
  }
  if (userAnswer !== null) {
    return 'incorrect';
  }
  return 'skipped';
}

function simpleAnswerResult(line: StatisticLine): AnswerResult {
  if (line.skipped) {
    return 'skipped';
  }
  return line.answerIsCorrect ? 'correct' : 'incorrect';
}

const EMPTY_SECTION: SectionCounts = {
  questionCount: 0,
  correct: 0,
  partial: 0,
  incorrect: 0,
  skipped: 0,
};

/**
 * _prepare_statistics (:389-489): per section the question count and the
 * correct/partial/incorrect/skipped split, then the totals. A char box line
 * only counts when the question counts comments as answers.
 */
export function prepareStatistics(input: StatisticsInput): StatisticsResult {
  const bySection: Record<string, SectionCounts> = {};
  const seen = new Set<number>();
  const scoredQuestions = input.predefinedQuestions.filter((question) => {
    if (!question.isScoredQuestion || seen.has(question.id)) {
      return false;
    }
    seen.add(question.id);
    return true;
  });

  for (const question of scoredQuestions) {
    const correctSuggestedIds = question.suggestedAnswers
      .filter((answer) => answer.isCorrect)
      .map((answer) => answer.id);
    const incorrectScoredIds = question.suggestedAnswers
      .filter((answer) => !answer.isCorrect && answer.answerScore > 0)
      .map((answer) => answer.id);
    const section = question.pageTitle || 'Uncategorized';
    const lines = input.lines.filter(
      (line) =>
        line.questionId === question.id &&
        (line.answerType !== 'char_box' || question.commentCountAsAnswer),
    );
    let result: AnswerResult;
    if (question.questionType === 'simple_choice') {
      result = simpleChoiceAnswerResult(
        lines[0] ?? emptyLine(question.id),
        correctSuggestedIds,
        incorrectScoredIds,
      );
    } else if (question.questionType === 'multiple_choice') {
      result = multipleChoiceAnswerResult(lines, correctSuggestedIds);
    } else {
      result = simpleAnswerResult(lines[0] ?? emptyLine(question.id));
    }
    const counts = bySection[section] ?? EMPTY_SECTION;
    bySection[section] = {
      questionCount: counts.questionCount + 1,
      correct: counts.correct + (result === 'correct' ? 1 : 0),
      partial: counts.partial + (result === 'partial' ? 1 : 0),
      incorrect: counts.incorrect + (result === 'incorrect' ? 1 : 0),
      skipped: counts.skipped + (result === 'skipped' ? 1 : 0),
    };
  }

  let correct = 0;
  let partial = 0;
  let incorrect = 0;
  let skipped = 0;
  for (const counts of Object.values(bySection)) {
    correct += counts.correct;
    partial += counts.partial;
    incorrect += counts.incorrect;
    skipped += counts.skipped;
  }
  return {
    bySection,
    totals: [
      { text: 'Correct', count: correct },
      { text: 'Partially', count: partial },
      { text: 'Incorrect', count: incorrect },
      { text: 'Unanswered', count: skipped },
    ],
  };
}

/** An empty recordset: Boolean fields read False there. */
function emptyLine(questionId: number): StatisticLine {
  return {
    questionId,
    answerType: null,
    suggestedAnswerId: null,
    skipped: false,
    answerIsCorrect: false,
  };
}
