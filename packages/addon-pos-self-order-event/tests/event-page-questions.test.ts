import { describe, expect, test } from 'bun:test';

import {
  defaultQuestionValidators,
  getFieldErrorClass,
  getFieldKey,
  getInputProps,
  groupEventQuestions,
  isTextInput,
  isUserDataField,
  markTouched,
  ticketForms,
  validateAnswers,
  validateQuestion,
} from '../event-page';
import type { EventQuestion } from '../index';

// Odoo 20 source: odoo-old/addons/pos_self_order_event/static/src/app/pages/
//   event_page/event_page.js (pinned 67611077d3ee)
// Odoo case: static/tests/unit/pages/event_page.test.js `validateQuestion`.

const question = (overrides: Partial<EventQuestion> = {}): EventQuestion => ({
  id: 1,
  questionType: 'text_box',
  oncePerOrder: false,
  isMandatoryAnswer: false,
  ...overrides,
});

describe('validateQuestion (:97-111)', () => {
  // The exact Odoo test expectations.
  test('the Odoo cases', () => {
    expect(validateQuestion(question({ questionType: 'email' }), 'invalid')).toBe(false);
    expect(validateQuestion(question({ questionType: 'email' }), 'test@example.com')).toBe(true);
    expect(validateQuestion(question({ questionType: 'phone' }), '+1234567890')).toBe(true);
    expect(validateQuestion(question({ questionType: 'phone' }), 'abc')).toBe(false);
    expect(validateQuestion(question({ isMandatoryAnswer: true }), '')).toBe(false);
    expect(validateQuestion(question({ isMandatoryAnswer: true }), 'answer')).toBe(true);
  });

  test('an optional empty answer is valid and mandatory is trimmed', () => {
    expect(validateQuestion(question(), '')).toBe(true);
    expect(validateQuestion(question(), undefined)).toBe(true);
    expect(validateQuestion(question({ isMandatoryAnswer: true }), '   ')).toBe(false);
  });

  test('the validators are a seam', () => {
    expect(
      validateQuestion(question({ questionType: 'email' }), 'anything', {
        isValidEmail: () => true,
        isValidPhone: () => false,
      }),
    ).toBe(true);
    expect(defaultQuestionValidators.isValidPhone('+32 470 12 34 56')).toBe(true);
  });
});

describe('the event question helpers', () => {
  test('eventQuestions splits once_per_order (:48-54)', () => {
    const grouped = groupEventQuestions([
      question({ id: 1, oncePerOrder: true }),
      question({ id: 2, oncePerOrder: false }),
    ]);
    expect(grouped.all).toHaveLength(2);
    expect(grouped.global.map((q) => q.id)).toEqual([1]);
    expect(grouped.ticket.map((q) => q.id)).toEqual([2]);
  });

  test('ticketForms makes one form per ticket, index 1..qty (:65-74)', () => {
    expect(
      ticketForms(
        [
          { id: 10, name: 'VIP' },
          { id: 11, name: 'Standard' },
        ],
        { 10: 2, 11: 1 },
      ),
    ).toEqual([
      { ticketId: 10, ticketName: 'VIP', index: 1 },
      { ticketId: 10, ticketName: 'VIP', index: 2 },
      { ticketId: 11, ticketName: 'Standard', index: 1 },
    ]);
    expect(ticketForms([{ id: 10, name: 'VIP' }], {})).toEqual([]);
  });

  test('isTextInput and isUserDataFields (:78-85)', () => {
    for (const type of ['text_box', 'name', 'email', 'phone', 'company_name'] as const) {
      expect(isTextInput(type)).toBe(true);
    }
    expect(isTextInput('simple_choice')).toBe(false);
    for (const type of ['name', 'email', 'phone', 'company_name'] as const) {
      expect(isUserDataField(type)).toBe(true);
    }
    expect(isUserDataField('text_box')).toBe(false);
    expect(isUserDataField('simple_choice')).toBe(false);
  });

  test('getInputProps maps the question type (:86-95)', () => {
    expect(getInputProps('email')).toEqual({ type: 'email', placeholder: 'Email' });
    expect(getInputProps('phone')).toEqual({ type: 'tel', placeholder: 'Phone' });
    expect(getInputProps('name')).toEqual({ type: 'text', placeholder: 'Full Name' });
    expect(getInputProps('company_name')).toEqual({
      type: 'text',
      placeholder: 'Company Name',
    });
    expect(getInputProps('simple_choice')).toEqual({ type: 'text', placeholder: '' });
  });

  test('validateAnswers checks every global answer and every form (:113-122)', () => {
    const questions = groupEventQuestions([
      question({ id: 1, questionType: 'name', oncePerOrder: true, isMandatoryAnswer: true }),
      question({ id: 2, questionType: 'email', oncePerOrder: false }),
    ]);
    const forms = [{ ticketId: 10, ticketName: 'VIP', index: 1 }];

    expect(
      validateAnswers({
        questions,
        globalAnswers: {},
        forms: [],
        ticketDetails: {},
      }),
    ).toBe(false);

    expect(
      validateAnswers({
        questions,
        globalAnswers: { 1: 'Guest' },
        forms,
        ticketDetails: { '10_1': { 2: { title: 'Email', value: 'bad' } } },
      }),
    ).toBe(false);

    expect(
      validateAnswers({
        questions,
        globalAnswers: { 1: 'Guest' },
        forms,
        ticketDetails: { '10_1': { 2: { title: 'Email', value: 'guest@example.com' } } },
      }),
    ).toBe(true);

    // No form means the ticket questions are not asked.
    expect(
      validateAnswers({ questions, globalAnswers: { 1: 'Guest' }, forms: [], ticketDetails: {} }),
    ).toBe(true);
  });

  test('markTouched returns a new set (:124-126)', () => {
    const before = new Set(['a']);
    const after = markTouched(before, 'b');
    expect([...after]).toEqual(['a', 'b']);
    expect([...before]).toEqual(['a']);
  });

  test('getFieldKey uses the form prefix only for a ticket form (:128-133)', () => {
    expect(getFieldKey({ id: 3 })).toBe('3');
    expect(getFieldKey({ id: 3 }, { ticketId: 10, index: 2 })).toBe('10_2_3');
  });

  test('getFieldErrorClass only marks touched invalid fields (:135-145)', () => {
    const email = question({ id: 3, questionType: 'email' });
    const base = {
      question: email,
      ticketDetails: {},
      globalAnswers: { 3: 'bad' },
    };
    expect(getFieldErrorClass({ ...base, touchedFields: new Set() })).toBe('');
    expect(getFieldErrorClass({ ...base, touchedFields: new Set(['3']) })).toBe(
      'border border-danger',
    );
    expect(
      getFieldErrorClass({
        ...base,
        globalAnswers: { 3: 'guest@example.com' },
        touchedFields: new Set(['3']),
      }),
    ).toBe('');
    expect(
      getFieldErrorClass({
        question: email,
        form: { ticketId: 10, index: 1 },
        ticketDetails: { '10_1': { 3: { title: 'Email', value: 'bad' } } },
        globalAnswers: {},
        touchedFields: new Set(['10_1_3']),
      }),
    ).toBe('border border-danger');
  });
});
