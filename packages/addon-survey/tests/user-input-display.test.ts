import { describe, expect, test } from 'bun:test';

import type { LineDisplayNameInput } from '../index';
import { computeLineDisplayName } from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _compute_display_name :756-783
// Odoo cases: odoo-old/addons/survey/tests/test_survey.py
//   test_answer_display_name :91-135 (frozen at 2020-02-15 18:00, Brussels user)

const displayName = (values: Partial<LineDisplayNameInput>): string =>
  computeLineDisplayName({
    answerType: null,
    valueCharBox: null,
    valueTextBox: null,
    valueNumericalBox: null,
    valueScale: null,
    valueDate: null,
    valueDatetime: null,
    suggestedAnswerValue: null,
    matrixRowId: null,
    matrixRowValue: null,
    timeZone: 'Europe/Brussels',
    ...values,
  });

describe('computeLineDisplayName (_compute_display_name, :756-783)', () => {
  test('a char box shows its text', () => {
    expect(displayName({ answerType: 'char_box', valueCharBox: 'Char box answer' })).toBe(
      'Char box answer',
    );
  });

  test('a text box is shortened to fifty columns', () => {
    expect(displayName({ answerType: 'text_box', valueTextBox: 'Text box answer' })).toBe(
      'Text box answer',
    );
  });

  test('a numerical box shows the float repr (test_answer_display_name)', () => {
    expect(displayName({ answerType: 'numerical_box', valueNumericalBox: 7 })).toBe('7.0');
  });

  test('a date and a datetime, in the user timezone (test_answer_display_name)', () => {
    expect(displayName({ answerType: 'date', valueDate: new Date('2020-02-15T00:00:00Z') })).toBe(
      '2020-02-15',
    );
    // 18:00 UTC on 2020-02-15 is 19:00 in Brussels (winter, UTC+1).
    expect(
      displayName({ answerType: 'datetime', valueDatetime: new Date('2020-02-15T18:00:00Z') }),
    ).toBe('2020-02-15 19:00:00');
  });

  test('a scale shows its integer', () => {
    expect(displayName({ answerType: 'scale', valueScale: 3 })).toBe('3');
  });

  test('a suggestion shows its value, with the matrix row', () => {
    expect(displayName({ answerType: 'suggestion', suggestedAnswerValue: 'SChoice0' })).toBe(
      'SChoice0',
    );
    expect(
      displayName({
        answerType: 'suggestion',
        suggestedAnswerValue: 'Column0',
        matrixRowId: 4,
        matrixRowValue: 'Row0',
      }),
    ).toBe('Column0: Row0');
  });

  test('an empty value falls back to Skipped', () => {
    expect(displayName({ answerType: 'char_box', valueCharBox: '' })).toBe('Skipped');
    expect(displayName({})).toBe('Skipped');
  });
});
