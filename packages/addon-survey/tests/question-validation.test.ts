import { describe, expect, test } from 'bun:test';

import { emailNormalize } from '../email';
import { areValidAnswers, validateQuestion, type QuestionValidationValues } from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_question.py (pinned
// 67611077d3ee)
//   validate_question       :456-490
//   _validate_char_box      :492-504
//   _validate_numerical_box :506-517
//   _validate_date          :519-541
//   _validate_choice        :543-563
//   _validate_matrix        :565-573
//   _validate_scale         :575-580
//   _are_valid_answers      :582-588
// Odoo tests: odoo-old/addons/survey/tests/test_survey.py
// Odoo returns {question.id: error}; one question at a time here, so the tests
// compare the message.

function question(overrides: Partial<QuestionValidationValues>): QuestionValidationValues {
  return {
    id: 1,
    questionType: 'text_box',
    constrMandatory: false,
    constrErrorMsg: null,
    surveyUsersCanGoBack: false,
    validationEmail: false,
    validationRequired: false,
    validationLengthMin: 0,
    validationLengthMax: 0,
    validationErrorMsg: null,
    validationMinFloatValue: 0,
    validationMaxFloatValue: 0,
    validationMinDate: null,
    validationMaxDate: null,
    validationMinDatetime: null,
    validationMaxDatetime: null,
    commentCountAsAnswer: false,
    suggestedAnswerIds: [],
    matrixRowIds: [],
    ...overrides,
  };
}

describe('validateQuestion (validate_question, :456-490)', () => {
  test('every question type rejects an empty mandatory answer', () => {
    // test_survey.py:137-144 (test_answer_validation_mandatory): each type of
    // _create_one_question_per_type has constr_mandatory True and
    // constr_error_msg 'TestError'; validate_question('') returns it.
    const types = [
      'text_box',
      'char_box',
      'numerical_box',
      'scale',
      'date',
      'datetime',
      'simple_choice',
      'multiple_choice',
      'matrix',
    ] as const;
    for (const questionType of types) {
      expect(
        validateQuestion(
          question({
            questionType,
            constrMandatory: true,
            constrErrorMsg: 'TestError',
            matrixRowIds: [10, 11],
          }),
          '',
        ),
      ).toBe('TestError');
    }
  });

  test('a mandatory empty answer is accepted when users can go back', () => {
    // Source-derived: the constr_mandatory branch requires
    // not survey_id.users_can_go_back (:466-468).
    expect(
      validateQuestion(
        question({ questionType: 'text_box', constrMandatory: true, surveyUsersCanGoBack: true }),
        '',
      ),
    ).toBeNull();
  });

  test('a non-mandatory empty answer is valid', () => {
    expect(validateQuestion(question({ questionType: 'text_box' }), '')).toBeNull();
  });
});

describe('validateDate (_validate_date, :519-541)', () => {
  test('the Odoo date cases', () => {
    // test_survey.py:146-170 (test_answer_validation_date): min 2015-03-20,
    // max 2015-03-25, error 'ValidationError'.
    const values = question({
      questionType: 'date',
      validationRequired: true,
      validationMinDate: '2015-03-20',
      validationMaxDate: '2015-03-25',
      validationErrorMsg: 'ValidationError',
    });
    expect(validateQuestion(values, 'Is Alfred an answer?')).toBe('This is not a date');
    expect(validateQuestion(values, '2015-03-19')).toBe('ValidationError');
    expect(validateQuestion(values, '2015-03-26')).toBe('ValidationError');
    expect(validateQuestion(values, '2015-03-25')).toBeNull();
  });

  test('an open range bounds only the given side', () => {
    const minimum = question({
      questionType: 'date',
      validationRequired: true,
      validationMinDate: '2015-03-20',
      validationErrorMsg: 'ValidationError',
    });
    expect(validateQuestion(minimum, '2015-03-19')).toBe('ValidationError');
    expect(validateQuestion(minimum, '2030-01-01')).toBeNull();
    const maximum = question({
      questionType: 'date',
      validationRequired: true,
      validationMaxDate: '2015-03-25',
      validationErrorMsg: 'ValidationError',
    });
    expect(validateQuestion(maximum, '2030-01-01')).toBe('ValidationError');
    expect(validateQuestion(maximum, '2015-03-19')).toBeNull();
  });

  test('datetime values compare as datetimes', () => {
    const values = question({
      questionType: 'datetime',
      validationRequired: true,
      validationMinDatetime: '2020-01-01 08:00:00',
      validationMaxDatetime: '2020-01-01 10:00:00',
      validationErrorMsg: 'ValidationError',
    });
    expect(validateQuestion(values, '2020-01-01 07:59:59')).toBe('ValidationError');
    expect(validateQuestion(values, '2020-01-01 09:00:00')).toBeNull();
    expect(validateQuestion(values, '2020-01-01 10:00:01')).toBe('ValidationError');
  });
});

describe('validateNumericalBox (_validate_numerical_box, :506-517)', () => {
  test('the Odoo numerical cases', () => {
    // test_survey.py:172-196 (test_answer_validation_numerical): min 2.2,
    // max 3.3, error 'ValidationError'.
    const values = question({
      questionType: 'numerical_box',
      validationRequired: true,
      validationMinFloatValue: 2.2,
      validationMaxFloatValue: 3.3,
      validationErrorMsg: 'ValidationError',
    });
    expect(validateQuestion(values, 'Is Alfred an answer?')).toBe('This is not a number');
    expect(validateQuestion(values, '2.0')).toBe('ValidationError');
    expect(validateQuestion(values, '4.0')).toBe('ValidationError');
    expect(validateQuestion(values, '2.9')).toBeNull();
  });
});

describe('validateCharBox (_validate_char_box, :492-504)', () => {
  test('the Odoo email cases', () => {
    // test_survey.py:198-209 (test_answer_validation_char_box_email).
    const values = question({ questionType: 'char_box', validationEmail: true });
    expect(validateQuestion(values, 'not an email')).toBe('This answer must be an email address');
    expect(validateQuestion(values, 'email@example.com')).toBeNull();
  });

  test('the Odoo length cases', () => {
    // test_survey.py:212-231 (test_answer_validation_char_box_length): min 2,
    // max 8, error 'ValidationError'.
    const values = question({
      questionType: 'char_box',
      validationRequired: true,
      validationLengthMin: 2,
      validationLengthMax: 8,
      validationErrorMsg: 'ValidationError',
    });
    expect(validateQuestion(values, 'l')).toBe('ValidationError');
    expect(validateQuestion(values, 'waytoomuchlonganswer')).toBe('ValidationError');
    expect(validateQuestion(values, 'valid')).toBeNull();
  });
});

describe('validateChoice (_validate_choice, :543-563)', () => {
  const values = question({
    questionType: 'simple_choice',
    constrMandatory: true,
    constrErrorMsg: 'TestError',
    commentCountAsAnswer: true,
    suggestedAnswerIds: [10, 11],
  });

  test('the Odoo multiple answer scenarios', () => {
    // test_survey.py:233-282 (test_simple_choice_validation_multiple_answers).
    expect(validateQuestion(values, [10, 11], null)).toBe(
      'For this question, you can only select one answer.',
    );
    expect(validateQuestion(values, 10, 'This comment also counts')).toBe(
      'For this question, you can only select one answer.',
    );
    expect(validateQuestion(values, 10, null)).toBeNull();
    expect(validateQuestion(values, '', 'This comment also counts')).toBeNull();
  });

  test('the Odoo comment cases', () => {
    // test_survey.py:284-310 (test_answer_validation_comment).
    const counts = question({
      questionType: 'multiple_choice',
      constrMandatory: true,
      constrErrorMsg: 'TestError',
      commentCountAsAnswer: true,
      suggestedAnswerIds: [10, 11],
    });
    expect(validateQuestion(counts, '', 'This comment is a valid answer.')).toBeNull();
    const doesNotCount = { ...counts, commentCountAsAnswer: false };
    expect(validateQuestion(doesNotCount, '', 'This comment is not enough.')).toBe('TestError');
  });

  test('an answer id outside the question is invalid', () => {
    // _are_valid_answers (:582-588).
    expect(validateQuestion(values, 12, null)).toBe('The answer you entered is not valid.');
  });
});

describe('validateMatrix (_validate_matrix, :565-573)', () => {
  const values = question({
    questionType: 'matrix',
    constrMandatory: true,
    constrErrorMsg: 'TestError',
    suggestedAnswerIds: [20, 21],
    matrixRowIds: [10, 11],
  });

  test('each row needs an answer when mandatory', () => {
    expect(validateQuestion(values, { 10: [20] }, null)).toBe('TestError');
    expect(validateQuestion(values, { 10: [20], 11: [21] }, null)).toBeNull();
  });

  test('rows and columns must belong to the question', () => {
    expect(validateQuestion(values, { 10: [20], 12: [21] }, null)).toBe(
      'The answer you entered is not valid.',
    );
    expect(validateQuestion(values, { 10: [20], 11: [99] }, null)).toBe(
      'The answer you entered is not valid.',
    );
  });
});

describe('validateScale (_validate_scale, :575-580)', () => {
  test('a mandatory scale needs a value unless users can go back', () => {
    const values = question({
      questionType: 'scale',
      constrMandatory: true,
      constrErrorMsg: 'TestError',
    });
    expect(validateQuestion(values, '', null)).toBe('TestError');
    expect(validateQuestion({ ...values, surveyUsersCanGoBack: true }, '', null)).toBeNull();
    expect(validateQuestion(values, 3, null)).toBeNull();
  });
});

describe('areValidAnswers (_are_valid_answers, :582-588)', () => {
  test('ids must be integers, unique and known', () => {
    expect(areValidAnswers([10, 11], [10, 11, 12])).toBe(true);
    expect(areValidAnswers([10, 10], [10, 11])).toBe(false);
    expect(areValidAnswers([10, 12], [10, 11])).toBe(false);
    expect(areValidAnswers(['10', '11'], [10, 11])).toBe(true);
    expect(areValidAnswers(['x'], [10])).toBe(false);
    expect(areValidAnswers([1.5], [1])).toBe(false);
  });
});

describe('emailNormalize', () => {
  test('one address is normalized and the domain lowercased', () => {
    expect(emailNormalize('email@example.com')).toBe('email@example.com');
    expect(emailNormalize('Name <NaMe@DoMaIn.CoM>')).toBe('name@domain.com');
    expect(emailNormalize('not an email')).toBeNull();
    expect(emailNormalize('a@b.com, c@d.com')).toBeNull();
  });
});
