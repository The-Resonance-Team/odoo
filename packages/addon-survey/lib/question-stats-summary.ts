// Pure ports of survey.question statistics summaries and correct answers.
// Source: odoo-old/addons/survey/models/survey_question.py (pinned 67611077d3ee)
//   _get_stats_summary_data        :771-782
//   _get_stats_summary_data_choice :784-800
//   _get_stats_summary_data_numerical:802-809
//   _get_stats_summary_data_scored :811-821
//   _get_correct_answers           :823-854

import type { StatisticsLine, StatsDataValues } from './question-stats';
import { roundHalfEven } from './text';
import type { QuestionType } from './types';

export interface ChoiceSummary {
  readonly rightAnswers: number[];
  readonly rightInputsCount: number;
  readonly partialInputsCount: number;
}

export interface NumericalSummary {
  readonly numericalMax: number;
  readonly numericalMin: number;
  readonly numericalAverage: number;
}

export interface ScoredSummary {
  readonly commonLines: readonly (readonly [unknown, number])[];
  readonly rightInputsCount: number;
}

export type StatsSummary = Partial<ChoiceSummary & NumericalSummary & ScoredSummary>;

/**
 * `_get_stats_summary_data` (survey_question.py:771-782): merge the summary
 * of the question type (choice, numerical or scale) and, for scoreable types,
 * the scored summary.
 */
export function getStatsSummaryData(
  values: StatsDataValues & { readonly valueOf: (line: StatisticsLine) => unknown },
): StatsSummary {
  let summary: StatsSummary = {};
  if (values.questionType === 'simple_choice' || values.questionType === 'multiple_choice') {
    summary = { ...summary, ...getStatsSummaryDataChoice(values) };
  } else if (values.questionType === 'numerical_box') {
    summary = {
      ...summary,
      ...getStatsSummaryDataNumerical(values.lines, (line) => line.valueNumericalBox),
    };
  } else if (values.questionType === 'scale') {
    summary = {
      ...summary,
      ...getStatsSummaryDataNumerical(values.lines, (line) => line.valueScale),
    };
  }
  if (
    values.questionType === 'numerical_box' ||
    values.questionType === 'date' ||
    values.questionType === 'datetime' ||
    values.questionType === 'scale'
  ) {
    summary = { ...summary, ...getStatsSummaryDataScored(values.lines, values.valueOf) };
  }
  return summary;
}

/**
 * `_get_stats_summary_data_choice` (survey_question.py:784-800): right inputs
 * are answers with every chosen answer correct; a multiple-choice input that
 * is a strict subset of the correct answers is partial.
 */
export function getStatsSummaryDataChoice(values: StatsDataValues): ChoiceSummary {
  const rightAnswers = values.suggestedAnswers
    .filter((answer) => answer.isCorrect)
    .map((answer) => answer.id);
  const rightInputs = new Set<number>();
  const partialInputs = new Set<number>();
  if (values.questionType === 'multiple_choice') {
    const byInput = new Map<number, StatisticsLine[]>();
    for (const line of values.lines) {
      const lines = byInput.get(line.userInputId) ?? [];
      lines.push(line);
      byInput.set(line.userInputId, lines);
    }
    for (const [userInputId, lines] of byInput) {
      const chosen = new Set(
        lines
          .filter((line) => line.answerIsCorrect)
          .map((line) => line.suggestedAnswerId)
          .filter((id): id is number => id !== null),
      );
      const isSubset = [...chosen].every((id) => rightAnswers.includes(id));
      if (chosen.size > 0 && isSubset && chosen.size < rightAnswers.length) {
        partialInputs.add(userInputId);
      } else if (chosen.size > 0) {
        rightInputs.add(userInputId);
      }
    }
  } else {
    for (const line of values.lines) {
      if (line.answerIsCorrect) {
        rightInputs.add(line.userInputId);
      }
    }
  }
  return {
    rightAnswers,
    rightInputsCount: rightInputs.size,
    partialInputsCount: partialInputs.size,
  };
}

/** `_get_stats_summary_data_numerical` (survey_question.py:802-809). */
export function getStatsSummaryDataNumerical(
  lines: readonly StatisticsLine[],
  valueOf: (line: StatisticsLine) => number | null,
): NumericalSummary {
  const allValues = lines
    .filter((line) => !line.skipped)
    .map(valueOf)
    .filter((value): value is number => value !== null);
  const sum = allValues.reduce((total, value) => total + value, 0);
  return {
    numericalMax: allValues.length > 0 ? Math.max(...allValues) : 0,
    numericalMin: allValues.length > 0 ? Math.min(...allValues) : 0,
    numericalAverage: roundHalfEven(sum / (allValues.length || 1), 2),
  };
}

/** `_get_stats_summary_data_scored` (survey_question.py:811-821). */
export function getStatsSummaryDataScored(
  lines: readonly StatisticsLine[],
  valueOf: (line: StatisticsLine) => unknown,
): ScoredSummary {
  const counts = new Map<unknown, number>();
  for (const line of lines.filter((candidate) => !candidate.skipped)) {
    const value = valueOf(line);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const commonLines = [...counts.entries()].sort((left, right) => right[1] - left[1]).slice(0, 5);
  return {
    commonLines,
    rightInputsCount: new Set(
      lines.filter((line) => line.answerIsCorrect).map((line) => line.userInputId),
    ).size,
  };
}

export interface CorrectAnswerQuestion {
  readonly id: number;
  readonly questionType: QuestionType;
  readonly answerNumericalBox: number | null;
  /** ISO date. */
  readonly answerDate: string | null;
  /** Odoo datetime string. */
  readonly answerDatetime: string | null;
}

export interface SuggestedAnswerRow {
  readonly questionId: number | null;
  readonly id: number | null;
}

export type CorrectAnswer = number | string | number[] | null;

function formatUsDate(value: string | null): string | null {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
  return match ? `${match[2]}/${match[3]}/${match[1]}` : null;
}

function formatUsDatetime(value: string | null): string | null {
  const match = value
    ? /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value)
    : null;
  if (!match) {
    return null;
  }
  const hour = Number(match[4]);
  const period = hour < 12 ? 'AM' : 'PM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${match[2]}/${match[3]}/${match[1]} ${String(hour12).padStart(2, '0')}:${match[5]}:${match[6] ?? '00'} ${period}`;
}

/**
 * `_get_correct_answers` (survey_question.py:823-854): choice questions map
 * to their correct suggested answer ids, numerical/date/datetime to the
 * formatted correct answer. The en_US format is fixed; translations are not
 * ported.
 */
export function getCorrectAnswers(values: {
  readonly questions: readonly CorrectAnswerQuestion[];
  readonly suggestedAnswers: readonly SuggestedAnswerRow[];
}): Record<number, CorrectAnswer> {
  const correctAnswers: Record<number, CorrectAnswer> = {};
  const choiceQuestions = values.questions.filter(
    (question) =>
      question.questionType === 'simple_choice' || question.questionType === 'multiple_choice',
  );
  for (const row of values.suggestedAnswers) {
    // Odoo's search already filters is_correct; the row keeps only id and question.
    if (!row.id || row.questionId === null) {
      continue;
    }
    const existing = correctAnswers[row.questionId];
    if (Array.isArray(existing)) {
      existing.push(row.id);
    } else {
      correctAnswers[row.questionId] = [row.id];
    }
  }
  for (const question of values.questions) {
    if (choiceQuestions.includes(question)) {
      continue;
    }
    if (
      question.questionType !== 'numerical_box' &&
      question.questionType !== 'date' &&
      question.questionType !== 'datetime'
    ) {
      continue;
    }
    if (question.questionType === 'numerical_box') {
      correctAnswers[question.id] = question.answerNumericalBox as number;
    } else if (question.questionType === 'date') {
      correctAnswers[question.id] = formatUsDate(question.answerDate) as string;
    } else {
      correctAnswers[question.id] = formatUsDatetime(question.answerDatetime) as string;
    }
  }
  return correctAnswers;
}
