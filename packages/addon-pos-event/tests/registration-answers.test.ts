import { describe, expect, test } from 'bun:test';

import { buildRegistrationAnswerCommands, extractRegistrationData } from '../registration';

// Odoo 20 source: odoo-old/addons/pos_event/static/src/app/utils/event_util.js
// (pinned 67611077d3ee) createRegistrationAnswer :61-72 and
// extractRegistrationData :74-97.

describe('createRegistrationAnswer (event_util.js:61-72)', () => {
  test('uses a suggested answer id when present, else the text box', () => {
    expect(
      buildRegistrationAnswerCommands(new Set([1, 2]), new Set([5]), [
        ['1', '5'],
        ['2', 'hello'],
        ['1', '1'],
        ['99', '5'],
      ]),
    ).toEqual([
      ['create', { questionId: 1, valueAnswerId: 5 }],
      ['create', { questionId: 2, valueTextBox: 'hello' }],
      ['create', { questionId: 1, valueTextBox: '1' }],
      ['create', { questionId: null, valueAnswerId: 5 }],
    ]);
  });
});

describe('extractRegistrationData (event_util.js:74-97)', () => {
  const questions = new Map([
    [1, { questionType: 'name' }],
    [2, { questionType: 'email' }],
    [3, { questionType: 'simple_choice' }],
    [4, { questionType: 'phone' }],
  ]);

  test('skips empty/unknown answers and fills identification user data once', () => {
    expect(
      extractRegistrationData(questions, {
        1: 'Alice',
        2: '',
        3: '2',
        4: '12345678',
        99: 'ignored',
      }),
    ).toEqual({
      textAnswer: { 1: 'Alice', 3: '2', 4: '12345678' },
      userData: { name: 'Alice', phone: '12345678' },
    });
  });

  test('keeps seed user data values while still collecting the text answer', () => {
    expect(
      extractRegistrationData(
        questions,
        { 1: 'New Name', 2: 'new@x.com' },
        { email: 'seed@x.com', name: 'Seed Name' },
      ),
    ).toEqual({
      textAnswer: { 1: 'New Name', 2: 'new@x.com' },
      userData: { email: 'seed@x.com', name: 'Seed Name' },
    });
  });
});
