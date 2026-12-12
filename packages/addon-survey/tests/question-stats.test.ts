import { describe, expect, test } from 'bun:test';

import {
  getStatsData,
  getStatsDataAnswers,
  getStatsDataScale,
  getStatsGraphDataMatrix,
  getStatsSummaryData,
  type StatisticsLine,
  type StatsDataValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_question.py (pinned
// 67611077d3ee)
//   _get_stats_data                :677-688
//   _get_stats_data_answers        :690-718
//   _get_stats_graph_data_matrix   :720-746
//   _get_stats_data_scale          :748-769
//   _get_stats_summary_data        :771-782
//   _get_stats_summary_data_choice :784-800
//   _get_stats_summary_data_numerical:802-809
//   _get_stats_summary_data_scored :811-821
//   _get_correct_answers           :823-854
// Odoo tests: odoo-old/addons/survey/tests/test_survey_results.py,
// test_survey.py.

function line(overrides: Partial<StatisticsLine> & Pick<StatisticsLine, 'id'>): StatisticsLine {
  return {
    userInputId: 1,
    skipped: false,
    answerType: 'suggestion',
    suggestedAnswerId: null,
    matrixRowId: null,
    valueScale: null,
    valueNumericalBox: null,
    valueCharBox: null,
    answerIsCorrect: false,
    ...overrides,
  };
}

const scaleValues: StatsDataValues = {
  questionType: 'scale',
  title: 'How would you rate your experience on our website ?',
  lines: [line({ id: 1, valueScale: 5 }), line({ id: 2, valueScale: 7 })],
  suggestedAnswers: [],
  matrixRows: [],
  commentCountAsAnswer: false,
  scaleMin: 0,
  scaleMax: 10,
};

describe('getStatsDataScale (_get_stats_data_scale, :748-769)', () => {
  // test_survey_results.py:126-151 (test_statistics_scale): scale 0..10 with
  // answer values 5 and 7.
  test('one entry per scale value, skipped lines ignored', () => {
    const { tableData, graphData } = getStatsDataScale(scaleValues);
    expect(tableData).toEqual(
      Array.from({ length: 11 }, (_, value) => ({
        value: String(value),
        suggestedAnswer: null,
        count: value === 5 || value === 7 ? 1 : 0,
        countText: `${value === 5 || value === 7 ? 1 : 0} Votes`,
      })),
    );
    expect(graphData).toEqual(
      Array.from({ length: 11 }, (_, value) => ({
        text: String(value),
        count: value === 5 || value === 7 ? 1 : 0,
      })),
    );
  });

  test('a skipped line with no value is not a zero', () => {
    const skipped: StatsDataValues = {
      ...scaleValues,
      lines: [
        line({ id: 1, valueScale: 5 }),
        line({ id: 2, valueScale: null, skipped: true, answerType: null }),
      ],
    };
    const { tableData } = getStatsDataScale(skipped);
    expect(tableData.filter((entry) => entry.count > 0)).toEqual([
      { value: '5', suggestedAnswer: null, count: 1, countText: '1 Votes' },
    ]);
  });
});

describe('getStatsSummaryData (_get_stats_summary_data, :771-821)', () => {
  test('the Odoo scale summary', () => {
    // test_survey_results.py:126-151 expects max 7, min 5, average 6.
    const summary = getStatsSummaryData({ ...scaleValues, valueOf: (entry) => entry.valueScale });
    expect(summary.numericalMax).toBe(7);
    expect(summary.numericalMin).toBe(5);
    expect(summary.numericalAverage).toBe(6);
    expect(summary.commonLines).toEqual([
      [5, 1],
      [7, 1],
    ]);
    expect(summary.rightInputsCount).toBe(0);
  });

  test('after skipping one line the summary follows', () => {
    const skipped = {
      ...scaleValues,
      lines: [line({ id: 1, valueScale: 5 }), line({ id: 2, valueScale: null, skipped: true })],
      valueOf: (entry: StatisticsLine) => entry.valueScale,
    };
    const summary = getStatsSummaryData(skipped);
    expect(summary.numericalMax).toBe(5);
    expect(summary.numericalMin).toBe(5);
    expect(summary.numericalAverage).toBe(5);
  });
});

describe('getStatsDataAnswers (_get_stats_data_answers, :690-718)', () => {
  const base: StatsDataValues = {
    questionType: 'simple_choice',
    title: 'Q',
    lines: [
      line({ id: 1, suggestedAnswerId: 10 }),
      line({ id: 2, suggestedAnswerId: 10 }),
      line({ id: 3, suggestedAnswerId: 11 }),
      line({ id: 4, suggestedAnswerId: null, valueCharBox: 'a comment' }),
    ],
    suggestedAnswers: [
      { id: 10, value: 'A', valueLabel: 'A', isCorrect: false },
      { id: 11, value: 'B', valueLabel: 'B', isCorrect: false },
    ],
    matrixRows: [],
    commentCountAsAnswer: true,
    scaleMin: 0,
    scaleMax: 0,
  };

  test('counts per answer plus the comment bucket', () => {
    expect(getStatsDataAnswers(base).tableData).toEqual([
      { value: 'A', suggestedAnswer: 10, count: 2, countText: '2 Votes' },
      { value: 'B', suggestedAnswer: 11, count: 1, countText: '1 Votes' },
      { value: 'Other (see comments)', suggestedAnswer: null, count: 1, countText: '1 Votes' },
    ]);
  });

  test('comments are ignored when they do not count', () => {
    expect(getStatsDataAnswers({ ...base, commentCountAsAnswer: false }).tableData).toEqual([
      { value: 'A', suggestedAnswer: 10, count: 2, countText: '2 Votes' },
      { value: 'B', suggestedAnswer: 11, count: 1, countText: '1 Votes' },
    ]);
  });

  test('a comment line with an answer outside the question raises like Odoo', () => {
    const values = {
      ...base,
      lines: [line({ id: 1, suggestedAnswerId: 99, valueCharBox: 'a comment' })],
    };
    expect(() => getStatsDataAnswers(values)).toThrow(/KeyError/);
  });
});

describe('getStatsGraphDataMatrix (_get_stats_graph_data_matrix, :720-746)', () => {
  test('rows by columns and one graph series per answer', () => {
    const values: StatsDataValues = {
      questionType: 'matrix',
      title: 'M',
      lines: [
        line({ id: 1, matrixRowId: 10, suggestedAnswerId: 20 }),
        line({ id: 2, matrixRowId: 10, suggestedAnswerId: 20 }),
        line({ id: 3, matrixRowId: 11, suggestedAnswerId: 21 }),
      ],
      suggestedAnswers: [
        { id: 20, value: 'Spring', valueLabel: 'Spring', isCorrect: false },
        { id: 21, value: 'Summer', valueLabel: 'Summer', isCorrect: false },
      ],
      matrixRows: [
        { id: 10, value: 'Apples' },
        { id: 11, value: 'Strawberries' },
      ],
      commentCountAsAnswer: false,
      scaleMin: 0,
      scaleMax: 0,
    };
    const { tableData, graphData } = getStatsGraphDataMatrix(values);
    expect(tableData).toEqual([
      {
        row: 10,
        columns: [
          { suggestedAnswer: 20, count: 2 },
          { suggestedAnswer: 21, count: 0 },
        ],
      },
      {
        row: 11,
        columns: [
          { suggestedAnswer: 20, count: 0 },
          { suggestedAnswer: 21, count: 1 },
        ],
      },
    ]);
    expect(graphData).toEqual([
      {
        key: 'Spring',
        values: [
          { text: 'Apples', count: 2 },
          { text: 'Strawberries', count: 0 },
        ],
      },
      {
        key: 'Summer',
        values: [
          { text: 'Apples', count: 0 },
          { text: 'Strawberries', count: 1 },
        ],
      },
    ]);
  });

  test('a line with a row or answer outside the question raises like Odoo', () => {
    const values: StatsDataValues = {
      questionType: 'matrix',
      title: 'M',
      lines: [line({ id: 1, matrixRowId: 99, suggestedAnswerId: 20 })],
      suggestedAnswers: [{ id: 20, value: 'Spring', valueLabel: 'Spring', isCorrect: false }],
      matrixRows: [{ id: 10, value: 'Apples' }],
      commentCountAsAnswer: false,
      scaleMin: 0,
      scaleMax: 0,
    };
    expect(() => getStatsGraphDataMatrix(values)).toThrow(/KeyError/);
  });
});

describe('getStatsData (_get_stats_data, :677-688)', () => {
  test('a text question lists its lines and has no graph', () => {
    const lines = [line({ id: 1, answerType: 'text_box' })];
    expect(
      getStatsData({
        questionType: 'text_box',
        title: 'T',
        lines,
        suggestedAnswers: [],
        matrixRows: [],
        commentCountAsAnswer: false,
        scaleMin: 0,
        scaleMax: 0,
      }),
    ).toEqual({ tableData: lines, graphData: [] });
  });

  test('multiple choice wraps the answer graph under the question title', () => {
    const result = getStatsData({
      questionType: 'multiple_choice',
      title: 'MC',
      lines: [line({ id: 1, suggestedAnswerId: 10 })],
      suggestedAnswers: [{ id: 10, value: 'A', valueLabel: 'A', isCorrect: false }],
      matrixRows: [],
      commentCountAsAnswer: false,
      scaleMin: 0,
      scaleMax: 0,
    });
    expect(result.graphData).toEqual([{ key: 'MC', values: [{ text: 'A', count: 1 }] }]);
  });
});
