import { describe, expect, test } from 'bun:test';

import {
  applyCustomerAutofill,
  expandRegistrationData,
  getRegistrationFieldKey,
  getRegistrationValidationClass,
  initializeRegistrationState,
  isRegistrationConfirmEnabled,
  isValidRegistrationEmail,
  isQuestionMissingMandatoryAnswer,
  isValidRegistrationPhone,
  partitionRegistrationQuestions,
  planRegistrationConfirm,
  validateRegistrationQuestion,
  type RegistrationQuestion,
} from '../registration';

// Odoo 20 source: odoo-old/addons/pos_event/static/src/app/components/popup/
// event_registration_popup/event_registration_popup.js (pinned 67611077d3ee)
// :33-183 and its Odoo unit tests event_registration_popup.test.js.

const questions: RegistrationQuestion[] = [
  { id: 1, questionType: 'name', oncePerOrder: false, isMandatoryAnswer: true },
  { id: 2, questionType: 'email', oncePerOrder: false, isMandatoryAnswer: true },
  { id: 3, questionType: 'phone', oncePerOrder: false, isMandatoryAnswer: true },
  { id: 4, questionType: 'simple_choice', oncePerOrder: false, isMandatoryAnswer: false },
  { id: 5, questionType: 'company_name', oncePerOrder: false, isMandatoryAnswer: false },
];

describe('registration popup validation (event_registration_popup.js:99-146)', () => {
  test('validateQuestion: mandatory, email and phone (Odoo unit test)', () => {
    const mandatory = questions[0];
    const email = questions[1];
    const phone = questions[2];
    expect(validateRegistrationQuestion(mandatory, '')).toBe(false);
    expect(validateRegistrationQuestion(mandatory, '   ')).toBe(false);
    expect(validateRegistrationQuestion(mandatory, 'Jethalal')).toBe(true);
    expect(validateRegistrationQuestion(email, 'invalid')).toBe(false);
    expect(validateRegistrationQuestion(email, 'jetha@gada.com')).toBe(true);
    expect(validateRegistrationQuestion(phone, '123')).toBe(false);
    expect(validateRegistrationQuestion(phone, '+911234567890')).toBe(true);
    expect(isValidRegistrationPhone('12345678')).toBe(true);
    expect(isValidRegistrationPhone('+1 (234) 567-890')).toBe(true);
    expect(isValidRegistrationEmail('')).toBe(false);
    expect(isValidRegistrationEmail('jetha@gada.com')).toBe(true);
    expect(isQuestionMissingMandatoryAnswer(mandatory, '')).toBe(true);
    expect(isQuestionMissingMandatoryAnswer(mandatory, 'value')).toBe(false);
    expect(isQuestionMissingMandatoryAnswer(questions[3], '')).toBe(false);
  });

  test('getValidationClass shows error only after touched (Odoo unit test)', () => {
    const question = questions[0];
    const values: Record<string, string> = { 1: '' };
    const touched = new Set<string>();
    expect(getRegistrationValidationClass(question, values, touched, 0)).toBe('');
    touched.add(getRegistrationFieldKey(question.id, 0));
    expect(getRegistrationValidationClass(question, values, touched, 0)).toBe(
      'border border-danger',
    );
    values[1] = 'Valid value';
    expect(getRegistrationValidationClass(question, values, touched, 0)).toBe('');
  });

  test('field keys and question partition', () => {
    expect(getRegistrationFieldKey(4)).toBe('order:4');
    expect(getRegistrationFieldKey(4, null)).toBe('order:4');
    expect(getRegistrationFieldKey(4, 2)).toBe('reg:2:4');
    const partition = partitionRegistrationQuestions([
      ...questions,
      { id: 6, questionType: 'text_box', oncePerOrder: true, isMandatoryAnswer: false },
    ]);
    expect(partition.byRegistration.map((q) => q.id)).toEqual([1, 2, 3, 4, 5]);
    expect(partition.byOrder.map((q) => q.id)).toEqual([6]);
  });

  test('isConfirmEnabled stays false until required answers are valid (Odoo unit test)', () => {
    const state = initializeRegistrationState([{ qty: 1, ticketId: 1, productId: 106 }], questions);
    expect(isRegistrationConfirmEnabled(questions, state)).toBe(false);
    const filled = {
      ...state,
      byRegistration: [
        {
          ...state.byRegistration[0],
          questions: {
            1: 'Jethalal',
            2: 'test@test.com',
            3: '+911234567890',
            4: '1',
            5: '',
          },
        },
      ],
    };
    expect(isRegistrationConfirmEnabled(questions, filled)).toBe(true);
  });
});

describe('registration popup state and payload (event_registration_popup.js:33-183)', () => {
  test('confirm payload groups by ticket (Odoo unit test)', () => {
    const state = {
      byRegistration: [
        {
          ticketId: 1,
          productId: 106,
          questions: {
            1: 'Test User',
            2: 'test@test.com',
            3: '+911234567890',
            4: '1',
          },
        },
      ],
      byOrder: {},
    };
    const plan = planRegistrationConfirm(questions, state);
    expect(plan.kind).toBe('payload');
    if (plan.kind !== 'payload') return;
    expect(Object.keys(plan.payload.byRegistration)).toHaveLength(1);
    expect(parseInt(Object.keys(plan.payload.byRegistration)[0])).toBe(1);
    expect(Object.values(plan.payload.byRegistration[1][0])).toEqual([
      'Test User',
      'test@test.com',
      '+911234567890',
      '1',
    ]);
  });

  test('refuses missing mandatory answers with the alert', () => {
    const state = {
      byRegistration: [{ ticketId: 1, productId: 106, questions: { 1: 'Alice', 2: '', 3: '' } }],
      byOrder: {},
    };
    expect(planRegistrationConfirm(questions, state)).toEqual({
      kind: 'alert',
      title: 'Oh snap !',
      body: 'Please fill in all required fields',
    });
  });

  test('autofill first ticket with customer data (Odoo unit test)', () => {
    const state = initializeRegistrationState([{ qty: 2, ticketId: 1, productId: 106 }], questions);
    const filled = applyCustomerAutofill(state, questions, {
      name: 'Mitchell Admin',
      email: 'john@example.com',
      phone: '+1234567890',
      parentName: 'Don',
    });
    const [first, second] = filled.byRegistration.map((registration) => registration.questions);
    expect(Object.values(first)).toEqual([
      'Mitchell Admin',
      'john@example.com',
      '+1234567890',
      '',
      'Don',
    ]);
    expect(Object.values(second)).toEqual(['', '', '', '', '']);
  });

  test('initializes existing answers and expands quantities', () => {
    expect(
      expandRegistrationData([
        { qty: 2, id: 'a' },
        { qty: 0, id: 'b' },
      ]),
    ).toEqual([
      { qty: 2, id: 'a' },
      { qty: 2, id: 'a' },
    ]);
    const state = initializeRegistrationState(
      [
        {
          qty: 2,
          ticketId: 1,
          productId: 106,
          registrationIds: {
            '0': { 1: 'Alice', 6: 'Global' },
            '1': { 2: 'bob@x.com' },
          },
        },
      ],
      [
        ...questions,
        { id: 6, questionType: 'text_box', oncePerOrder: true, isMandatoryAnswer: false },
      ],
    );
    expect(state.byRegistration[0].questions).toEqual({
      1: 'Alice',
      2: '',
      3: '',
      4: '',
      5: '',
    });
    expect(state.byRegistration[1].questions).toEqual({
      1: '',
      2: 'bob@x.com',
      3: '',
      4: '',
      5: '',
    });
    expect(state.byOrder).toEqual({ 6: 'Global' });
  });
});
