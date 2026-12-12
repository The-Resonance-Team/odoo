// Pure ports of survey.question statistics helpers.
// Source: odoo-old/addons/survey/models/survey_question.py (pinned 67611077d3ee)
//   _get_stats_data                :677-688
//   _get_stats_data_answers        :690-718
//   _get_stats_graph_data_matrix   :720-746
//   _get_stats_data_scale          :748-769
//   _get_stats_summary_data        :771-782
//   _get_stats_summary_data_choice :784-800
//   _get_stats_summary_data_numerical:802-809
//   _get_stats_summary_data_scored :811-821
//   _get_correct_answers           :823-854
// Odoo returns recordsets and serializes with json.dumps; the port returns ids
// and plain values, and the caller serializes. Translations are not ported.

import type { QuestionType } from './types';

/** The subset of survey.user_input.line the statistics read. */
export interface StatisticsLine {
  readonly id: number;
  readonly userInputId: number;
  readonly skipped: boolean;
  readonly answerType: string | null;
  readonly suggestedAnswerId: number | null;
  readonly matrixRowId: number | null;
  readonly valueScale: number | null;
  readonly valueNumericalBox: number | null;
  readonly valueCharBox: string | null;
  readonly answerIsCorrect: boolean;
}

export interface SuggestedAnswer {
  readonly id: number;
  readonly value: string;
  readonly valueLabel: string;
  readonly isCorrect: boolean;
}

export interface MatrixRow {
  readonly id: number;
  readonly value: string;
}

export interface StatsTableAnswer {
  readonly value: string;
  readonly suggestedAnswer: number | null;
  readonly count: number;
  readonly countText: string;
}

export interface StatsGraphAnswer {
  readonly text: string;
  readonly count: number;
}

export interface StatsMatrixColumn {
  readonly suggestedAnswer: number;
  readonly count: number;
}

export interface StatsMatrixRow {
  readonly row: number;
  readonly columns: readonly StatsMatrixColumn[];
}

export interface StatsMatrixGraph {
  readonly key: string;
  readonly values: readonly { readonly text: string; readonly count: number }[];
}

export interface StatsData {
  readonly tableData: readonly unknown[];
  readonly graphData: readonly unknown[];
}

export interface StatsDataValues {
  readonly questionType: QuestionType;
  readonly title: string;
  readonly lines: readonly StatisticsLine[];
  readonly suggestedAnswers: readonly SuggestedAnswer[];
  readonly matrixRows: readonly MatrixRow[];
  readonly commentCountAsAnswer: boolean;
  readonly scaleMin: number;
  readonly scaleMax: number;
}

/**
 * `_get_stats_data` (survey_question.py:677-688): choice answers get the
 * answer table, multiple choice and scale wrap it in a titled graph, matrix
 * has its own shape, every other type lists the raw lines.
 */
export function getStatsData(values: StatsDataValues): StatsData {
  if (values.questionType === 'simple_choice') {
    return getStatsDataAnswers(values);
  }
  if (values.questionType === 'multiple_choice') {
    const answers = getStatsDataAnswers(values);
    return {
      tableData: answers.tableData,
      graphData: [{ key: values.title, values: answers.graphData }],
    };
  }
  if (values.questionType === 'matrix') {
    return getStatsGraphDataMatrix(values);
  }
  if (values.questionType === 'scale') {
    const scale = getStatsDataScale(values);
    return {
      tableData: scale.tableData,
      graphData: [{ key: values.title, values: scale.graphData }],
    };
  }
  return { tableData: values.lines, graphData: [] };
}

/**
 * `_get_stats_data_answers` (survey_question.py:690-718): count lines per
 * suggested answer; a void answer counts comments when a comment counts as an
 * answer. The "Other (see comments)" label is the untranslated source string.
 */
export function getStatsDataAnswers(values: StatsDataValues): StatsData {
  const answerIds: (number | null)[] = values.suggestedAnswers.map((answer) => answer.id);
  if (values.commentCountAsAnswer) {
    answerIds.push(null);
  }
  const counts = new Map<number | null, number>(answerIds.map((id) => [id, 0]));
  for (const line of values.lines) {
    const countsComment = Boolean(line.valueCharBox) && values.commentCountAsAnswer;
    if (counts.has(line.suggestedAnswerId) || countsComment) {
      if (counts.has(line.suggestedAnswerId)) {
        counts.set(line.suggestedAnswerId, (counts.get(line.suggestedAnswerId) ?? 0) + 1);
      }
    }
  }
  const label = (id: number | null): string =>
    id === null
      ? 'Other (see comments)'
      : (values.suggestedAnswers.find((answer) => answer.id === id)?.valueLabel ?? '');
  const tableData = answerIds.map((id) => ({
    value: label(id),
    suggestedAnswer: id,
    count: counts.get(id) ?? 0,
    countText: `${counts.get(id) ?? 0} Votes`,
  }));
  const graphData = answerIds.map((id) => ({
    text: label(id),
    count: counts.get(id) ?? 0,
  }));
  return { tableData, graphData };
}

/**
 * `_get_stats_graph_data_matrix` (survey_question.py:720-746): a table of
 * rows by columns and one graph series per suggested answer.
 */
export function getStatsGraphDataMatrix(values: StatsDataValues): StatsData {
  const counts = new Map<string, number>();
  for (const row of values.matrixRows) {
    for (const answer of values.suggestedAnswers) {
      counts.set(`${row.id}:${answer.id}`, 0);
    }
  }
  for (const line of values.lines) {
    if (line.matrixRowId !== null && line.suggestedAnswerId !== null) {
      const key = `${line.matrixRowId}:${line.suggestedAnswerId}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const tableData: StatsMatrixRow[] = values.matrixRows.map((row) => ({
    row: row.id,
    columns: values.suggestedAnswers.map((answer) => ({
      suggestedAnswer: answer.id,
      count: counts.get(`${row.id}:${answer.id}`) ?? 0,
    })),
  }));
  const graphData: StatsMatrixGraph[] = values.suggestedAnswers.map((answer) => ({
    key: answer.value,
    values: values.matrixRows.map((row) => ({
      text: row.value,
      count: counts.get(`${row.id}:${answer.id}`) ?? 0,
    })),
  }));
  return { tableData, graphData };
}

/**
 * `_get_stats_data_scale` (survey_question.py:748-769): one entry per scale
 * value from min to max, skipped lines ignored.
 */
export function getStatsDataScale(values: StatsDataValues): {
  tableData: StatsTableAnswer[];
  graphData: StatsGraphAnswer[];
} {
  const scaleValues: number[] = [];
  for (let value = values.scaleMin; value <= values.scaleMax; value += 1) {
    scaleValues.push(value);
  }
  const counts = new Map<number, number>(scaleValues.map((value) => [value, 0]));
  for (const line of values.lines) {
    if (!line.skipped && line.valueScale !== null && counts.has(line.valueScale)) {
      counts.set(line.valueScale, (counts.get(line.valueScale) ?? 0) + 1);
    }
  }
  return {
    tableData: scaleValues.map((value) => ({
      value: String(value),
      suggestedAnswer: null,
      count: counts.get(value) ?? 0,
      countText: `${counts.get(value) ?? 0} Votes`,
    })),
    graphData: scaleValues.map((value) => ({
      text: String(value),
      count: counts.get(value) ?? 0,
    })),
  };
}
