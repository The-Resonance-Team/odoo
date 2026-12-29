import { describe, expect, test } from 'bun:test';

import {
  classifyAnswerWrite,
  planRegistrationAnswerEdits,
  serializeOrderlineRegistrationAnswers,
} from '../registration';

// Odoo 20 source: odoo-old/addons/pos_event/static/src/app/screens/
// product_screen/order_summary/order_summary.js (pinned 67611077d3ee) :12-112.

const question = (id: number, questionType: string) => ({ id, questionType });

describe('order summary answer serialization and write classification', () => {
  test('serialize registration answers by index and question id', () => {
    expect(
      serializeOrderlineRegistrationAnswers([
        {
          answers: [
            { questionId: 1, valueTextBox: 'Text', valueAnswerId: null },
            { questionId: 2, valueTextBox: null, valueAnswerId: 9 },
            { questionId: 3, valueTextBox: null, valueAnswerId: null },
          ],
        },
        { answers: [{ questionId: 1, valueTextBox: 'Other', valueAnswerId: null }] },
      ]),
    ).toEqual({
      0: { 1: 'Text', 2: 9, 3: null },
      1: { 1: 'Other' },
    });
  });

  test('classifyAnswerWrite covers update, create, delete and none', () => {
    expect(classifyAnswerWrite('answer', true)).toBe('update');
    expect(classifyAnswerWrite('answer', false)).toBe('create');
    expect(classifyAnswerWrite('', true)).toBe('delete');
    expect(classifyAnswerWrite('', false)).toBe('none');
    expect(classifyAnswerWrite(0, true)).toBe('delete');
  });
});

describe('planRegistrationAnswerEdits (_processEventRegistrationResult, :39-102)', () => {
  test('updates only changed answers and identification fields', () => {
    const plan = planRegistrationAnswerEdits({
      questionsById: new Map([
        [1, question(1, 'name')],
        [2, question(2, 'email')],
        [3, question(3, 'simple_choice')],
        [4, question(4, 'text_box')],
      ]),
      registrations: [
        {
          id: 100,
          answers: [
            { id: 10, questionId: 1, valueTextBox: 'Old', valueAnswerId: null },
            { id: 11, questionId: 2, valueTextBox: null, valueAnswerId: null },
            { id: 12, questionId: 3, valueTextBox: null, valueAnswerId: 1 },
            { id: 13, questionId: 4, valueTextBox: 'same', valueAnswerId: null },
          ],
        },
      ],
      byRegistration: {
        5: [
          {
            1: 'New Name',
            2: 'new@x.com',
            3: '2',
            4: 'same',
          },
        ],
      },
      byOrder: {},
    });
    expect(plan.operations).toEqual([
      { kind: 'update', answerId: 10, questionId: 1, valueTextBox: 'New Name' },
      { kind: 'update', answerId: 11, questionId: 2, valueTextBox: 'new@x.com' },
      { kind: 'update', answerId: 12, questionId: 3, valueAnswerId: 2 },
    ]);
    expect(plan.registrationUpdates).toEqual([
      { registrationId: 100, fields: { name: 'New Name', email: 'new@x.com' } },
    ]);
  });

  test('creates answers and fields for a registration without existing answers', () => {
    const plan = planRegistrationAnswerEdits({
      questionsById: new Map([
        [1, question(1, 'name')],
        [3, question(3, 'simple_choice')],
      ]),
      registrations: [{ id: 200, answers: [] }],
      byRegistration: { 1: [{ 1: 'Alice', 3: '7' }] },
      byOrder: {},
    });
    expect(plan.operations).toEqual([
      { kind: 'create', registrationId: 200, questionId: 1, valueTextBox: 'Alice' },
      { kind: 'create', registrationId: 200, questionId: 3, valueAnswerId: 7 },
    ]);
    expect(plan.registrationUpdates).toEqual([{ registrationId: 200, fields: { name: 'Alice' } }]);
  });

  test('deletes an answer when the new value is empty and clears its field', () => {
    const plan = planRegistrationAnswerEdits({
      questionsById: new Map([[2, question(2, 'email')]]),
      registrations: [
        {
          id: 300,
          answers: [{ id: 20, questionId: 2, valueTextBox: 'a@b.c', valueAnswerId: null }],
        },
      ],
      byRegistration: { 1: [{ 2: '' }] },
      byOrder: {},
    });
    expect(plan.operations).toEqual([{ kind: 'delete', answerId: 20, questionId: 2 }]);
    expect(plan.registrationUpdates).toEqual([{ registrationId: 300, fields: { email: '' } }]);
  });

  test('applies global once-per-order answers to every registration after specific ones', () => {
    const plan = planRegistrationAnswerEdits({
      questionsById: new Map([
        [7, question(7, 'text_box')],
        [9, question(9, 'email')],
      ]),
      registrations: [
        {
          id: 1,
          answers: [{ id: 40, questionId: 9, valueTextBox: 'old@x', valueAnswerId: null }],
        },
        { id: 2, answers: [] },
      ],
      byRegistration: {
        1: [{ 7: 'T2-TB2-Answer' }, { 7: 'T1-TB2-Answer' }],
      },
      byOrder: { 9: 'global@x.com' },
    });
    expect(plan.operations).toEqual([
      { kind: 'create', registrationId: 1, questionId: 7, valueTextBox: 'T2-TB2-Answer' },
      { kind: 'create', registrationId: 2, questionId: 7, valueTextBox: 'T1-TB2-Answer' },
      { kind: 'update', answerId: 40, questionId: 9, valueTextBox: 'global@x.com' },
      { kind: 'create', registrationId: 2, questionId: 9, valueTextBox: 'global@x.com' },
    ]);
    expect(plan.registrationUpdates).toEqual([
      { registrationId: 1, fields: { email: 'global@x.com' } },
      { registrationId: 2, fields: { email: 'global@x.com' } },
    ]);
  });
});
