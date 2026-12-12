// Pure ports of survey.user_input._prepare_statistics and its answer-result
// helpers, in the line-shaped port style (docs/diff/survey-scoring.md).
// Source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee). One user input is one value in the port: the caller builds
// the per-input lines and questions and loops over inputs. The record-shaped
// port of the same method lives in lib/statistics.ts (./statistics).

import type { AnswerResult, AnswerType, QuestionType } from './types';

/** One survey.user_input.line, as the statistics read it. */
export interface StatisticsAnswerLine {
  readonly questionId: bigint;
  readonly answerType: AnswerType | null;
  readonly skipped: boolean;
  readonly answerIsCorrect: boolean;
  readonly suggestedAnswerId: bigint | null;
}

export interface StatisticsSuggestedAnswer {
  readonly id: bigint;
  readonly isCorrect: boolean;
  readonly answerScore: number;
}

/** One predefined question of the user input. */
export interface StatisticsQuestion {
  readonly id: bigint;
  readonly pageTitle: string | null;
  readonly questionType: QuestionType;
  readonly isScoredQuestion: boolean;
  readonly commentCountAsAnswer: boolean;
  readonly suggestedAnswers: readonly StatisticsSuggestedAnswer[];
}

export interface SimpleChoiceAnswerResultInput {
  readonly line: StatisticsAnswerLine | null;
  readonly correctAnswerIds: ReadonlySet<bigint>;
  readonly incorrectScoredAnswerIds: ReadonlySet<bigint>;
}

/**
 * `_simple_choice_question_answer_result` (survey_user_input.py:503-512):
 * a correct answer is correct, a wrong answer with a positive score is
 * partial, any other selected answer is incorrect, no answer is skipped.
 */
export function classifySimpleChoiceAnswer(input: SimpleChoiceAnswerResultInput): AnswerResult {
  const userAnswer =
    input.line !== null && !input.line.skipped ? input.line.suggestedAnswerId : null;
  if (userAnswer !== null && input.correctAnswerIds.has(userAnswer)) {
    return 'correct';
  }
  if (userAnswer !== null && input.incorrectScoredAnswerIds.has(userAnswer)) {
    return 'partial';
  }
  if (userAnswer !== null) {
    return 'incorrect';
  }
  return 'skipped';
}

function setsEqual(left: ReadonlySet<bigint>, right: ReadonlySet<bigint>): boolean {
  if (left.size !== right.size) {
    return false;
  }
  for (const value of left) {
    if (!right.has(value)) {
      return false;
    }
  }
  return true;
}

function isProperSubset(left: ReadonlySet<bigint>, right: ReadonlySet<bigint>): boolean {
  if (left.size === 0 || left.size >= right.size) {
    return false;
  }
  for (const value of left) {
    if (!right.has(value)) {
      return false;
    }
  }
  return true;
}

export interface MultipleChoiceAnswerResultInput {
  readonly lines: readonly StatisticsAnswerLine[];
  readonly correctAnswerIds: ReadonlySet<bigint>;
}

/**
 * `_multiple_choice_question_answer_result` (survey_user_input.py:491-501):
 * exactly the correct answers is correct, a non-empty proper subset is
 * partial, no correct answer but a wrong one is incorrect, else skipped.
 * Odoo compares recordsets, so the ids are sets here.
 */
export function classifyMultipleChoiceAnswer(input: MultipleChoiceAnswerResultInput): AnswerResult {
  const correctIds = new Set(
    input.lines
      .filter((line) => line.answerIsCorrect && !line.skipped)
      .map((line) => line.suggestedAnswerId)
      .filter((id): id is bigint => id !== null),
  );
  const hasIncorrect = input.lines.some((line) => !line.answerIsCorrect && !line.skipped);
  if (input.correctAnswerIds.size > 0 && setsEqual(correctIds, input.correctAnswerIds)) {
    return 'correct';
  }
  if (isProperSubset(correctIds, input.correctAnswerIds)) {
    return 'partial';
  }
  if (correctIds.size === 0 && hasIncorrect) {
    return 'incorrect';
  }
  return 'skipped';
}

/**
 * `_simple_question_answer_result` (survey_user_input.py:514-524): a skipped
 * line is skipped, a correct one correct, anything else incorrect (including
 * no line at all, as an empty Odoo recordset reads as not skipped).
 */
export function classifySimpleAnswer(line: StatisticsAnswerLine | null): AnswerResult {
  if (line !== null && line.skipped) {
    return 'skipped';
  }
  if (line !== null && line.answerIsCorrect) {
    return 'correct';
  }
  return 'incorrect';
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

export interface UserInputStatistics {
  readonly bySection: Readonly<Record<string, SectionCounts>>;
  readonly totals: readonly StatisticsTotal[];
}

export interface UserInputStatisticsInput {
  readonly questions: readonly StatisticsQuestion[];
  readonly lines: readonly StatisticsAnswerLine[];
}

/**
 * `_prepare_statistics` (survey_user_input.py:389-489): scored questions are
 * bucketed per section, with comments read as answers only when the question
 * counts them, then the four totals are summed. The section label is the page
 * title or Uncategorized.
 */
export function prepareUserInputStatistics(input: UserInputStatisticsInput): UserInputStatistics {
  const bySection: Record<
    string,
    { questionCount: number; correct: number; partial: number; incorrect: number; skipped: number }
  > = {};

  for (const question of input.questions.filter((candidate) => candidate.isScoredQuestion)) {
    const correctAnswerIds = new Set(
      question.suggestedAnswers.filter((answer) => answer.isCorrect).map((answer) => answer.id),
    );
    const incorrectScoredAnswerIds =
      question.questionType === 'simple_choice'
        ? new Set(
            question.suggestedAnswers
              .filter((answer) => !answer.isCorrect && answer.answerScore > 0)
              .map((answer) => answer.id),
          )
        : new Set<bigint>();
    const lines = input.lines.filter(
      (line) =>
        line.questionId === question.id &&
        (line.answerType !== 'char_box' || question.commentCountAsAnswer),
    );

    let result: AnswerResult;
    if (question.questionType === 'simple_choice') {
      result = classifySimpleChoiceAnswer({
        line: lines[0] ?? null,
        correctAnswerIds,
        incorrectScoredAnswerIds,
      });
    } else if (question.questionType === 'multiple_choice') {
      result = classifyMultipleChoiceAnswer({ lines, correctAnswerIds });
    } else {
      result = classifySimpleAnswer(lines[0] ?? null);
    }

    const section = question.pageTitle ?? 'Uncategorized';
    const counts = (bySection[section] ??= {
      questionCount: 0,
      correct: 0,
      partial: 0,
      incorrect: 0,
      skipped: 0,
    });
    counts.questionCount += 1;
    counts[result] += 1;
  }

  const sum = (key: keyof SectionCounts): number =>
    Object.values(bySection).reduce((total, counts) => total + counts[key], 0);
  return {
    bySection,
    totals: [
      { text: 'Correct', count: sum('correct') },
      { text: 'Partially', count: sum('partial') },
      { text: 'Incorrect', count: sum('incorrect') },
      { text: 'Unanswered', count: sum('skipped') },
    ],
  };
}
