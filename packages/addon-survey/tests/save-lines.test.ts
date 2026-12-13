import { describe, expect, test } from 'bun:test';

import {
  computeLineAnswerValues,
  computeLineCommentValues,
  planLineChoice,
  planLineMatrix,
  planSaveLines,
} from '../flow';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _save_lines              :281-307
//   _save_line_choice        :317-332
//   _save_line_matrix        :334-353
//   _get_line_answer_values  :355-375
//   _get_line_comment_values :376-386
// Odoo cases: odoo-old/addons/survey/tests/test_survey.py
//   test_skipped_values                    :430-444
//   test_multiple_choice_comment_not_skipped :446-468

describe('planSaveLines (_save_lines, :281-307)', () => {
  test('the question type selects the saving branch', () => {
    for (const questionType of [
      'char_box',
      'text_box',
      'scale',
      'numerical_box',
      'date',
      'datetime',
    ]) {
      expect(
        planSaveLines({ questionType, hasOldAnswers: false, overwriteExisting: true }).branch,
      ).toBe('simple');
    }
    for (const questionType of ['simple_choice', 'multiple_choice']) {
      expect(
        planSaveLines({ questionType, hasOldAnswers: false, overwriteExisting: true }).branch,
      ).toBe('choice');
    }
    expect(
      planSaveLines({ questionType: 'matrix', hasOldAnswers: false, overwriteExisting: true })
        .branch,
    ).toBe('matrix');
  });

  test('an unknown type raises the AttributeError message', () => {
    expect(
      planSaveLines({ questionType: 'weird', hasOldAnswers: false, overwriteExisting: true }),
    ).toEqual({
      branch: 'error',
      error: 'weird: This type of question has no saving function',
    });
  });

  test('an existing answer is refused before the branch', () => {
    expect(
      planSaveLines({ questionType: 'text_box', hasOldAnswers: true, overwriteExisting: false }),
    ).toEqual({
      branch: 'error',
      error: 'This answer cannot be overwritten.',
    });
    expect(
      planSaveLines({ questionType: 'text_box', hasOldAnswers: true, overwriteExisting: true })
        .branch,
    ).toBe('simple');
  });
});

describe('computeLineAnswerValues (_get_line_answer_values, :355-375)', () => {
  const values = (
    answer: string | number | null,
    answerType: Parameters<typeof computeLineAnswerValues>[0]['answerType'],
  ) => computeLineAnswerValues({ userInputId: 4, questionId: 7, answer, answerType });

  test('an empty answer saves a skipped line without answer type (test_skipped_values)', () => {
    for (const empty of [null, '', '   ']) {
      expect(values(empty, 'text_box')).toEqual({
        userInputId: 4,
        questionId: 7,
        skipped: true,
        answerType: null,
      });
    }
    // Zero is falsy in Python too, so a zero numerical answer is a skipped line.
    expect(values(0, 'numerical_box').skipped).toBe(true);
  });

  test('choice, numerical and scale answers are cast', () => {
    expect(values('3', 'suggestion').suggestedAnswerId).toBe(3);
    expect(values('2.5', 'numerical_box').valueNumericalBox).toBe(2.5);
    expect(values('3', 'scale').valueScale).toBe(3);
  });

  test('a malformed cast raises like Python int()/float()', () => {
    expect(() => values('1.5', 'suggestion')).toThrow();
    expect(() => values('1abc', 'numerical_box')).toThrow();
    expect(() => values('1.5', 'scale')).toThrow();
    // int() of a float truncates, as in Python.
    expect(values(1.5, 'scale').valueScale).toBe(1);
  });

  test('the other values are kept for the ORM', () => {
    expect(values('abc', 'char_box').valueCharBox).toBe('abc');
    expect(values('a text', 'text_box').valueTextBox).toBe('a text');
    expect(values('2024-01-02', 'date').valueDate).toBe('2024-01-02');
    expect(values('2024-01-02 03:04:05', 'datetime').valueDatetime).toBe('2024-01-02 03:04:05');
  });
});

describe('planLineChoice (_save_line_choice, :317-332)', () => {
  test('an empty choice saves a False answer to keep it skipped', () => {
    expect(planLineChoice({ answers: [], comment: null, commentCountAsAnswer: false })).toEqual({
      answerIds: [false],
      hasComment: false,
    });
  });

  test('a comment that counts as an answer skips the False line (test_multiple_choice_comment_not_skipped)', () => {
    expect(
      planLineChoice({
        answers: [],
        comment: 'This is only a comment',
        commentCountAsAnswer: true,
      }),
    ).toEqual({
      answerIds: [],
      hasComment: true,
    });
    expect(
      planLineChoice({
        answers: [],
        comment: 'This is only a comment',
        commentCountAsAnswer: false,
      }).answerIds,
    ).toEqual([false]);
  });

  test('selected answers are kept in order', () => {
    expect(
      planLineChoice({ answers: [2, 1], comment: 'note', commentCountAsAnswer: false }),
    ).toEqual({
      answerIds: [2, 1],
      hasComment: true,
    });
  });
});

describe('planLineMatrix (_save_line_matrix, :334-353)', () => {
  test('an empty matrix answer saves a False answer on the first row', () => {
    expect(planLineMatrix({ answers: new Map(), matrixRowIds: [10, 11], comment: null })).toEqual({
      rows: [{ rowId: 10, answerIds: [false] }],
      hasComment: false,
    });
  });

  test('each selected answer carries its row id', () => {
    expect(
      planLineMatrix({
        answers: new Map([
          [10, [1, 2]],
          [11, [3]],
        ]),
        matrixRowIds: [10, 11],
        comment: 'note',
      }),
    ).toEqual({
      rows: [
        { rowId: 10, answerIds: [1, 2] },
        { rowId: 11, answerIds: [3] },
      ],
      hasComment: true,
    });
  });

  test('no answer and no row saves nothing', () => {
    expect(planLineMatrix({ answers: new Map(), matrixRowIds: [], comment: null }).rows).toEqual(
      [],
    );
  });
});

describe('computeLineCommentValues (_get_line_comment_values, :376-386)', () => {
  test('a comment is a non-skipped char box line', () => {
    expect(computeLineCommentValues({ userInputId: 4, questionId: 7, comment: 'note' })).toEqual({
      userInputId: 4,
      questionId: 7,
      skipped: false,
      answerType: 'char_box',
      valueCharBox: 'note',
    });
  });
});
