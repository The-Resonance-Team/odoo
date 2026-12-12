import { describe, expect, test } from 'bun:test';

import {
  checkQuestionTypeForPages,
  computeBackgroundImage,
  computeBackgroundImageUrl,
  computePageId,
  computeQuestionIds,
  computeQuestionPlaceholder,
  computeQuestionType,
  computeSaveAsEmail,
  computeSaveAsNickname,
  computeScaleMaxLabelPlaceholder,
  computeScaleMinLabelPlaceholder,
  computeValidationRequired,
  defaultQuestionGet,
  type QuestionOrderEntry,
  QUESTION_DEFAULTS,
} from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_question.py (pinned
// 67611077d3ee)
//   default_get                          :51-59
//   _check_question_type_for_pages       :237-243
//   _compute_question_placeholder        :247-251
//   _compute_scale_min_label_placeholder :254-256
//   _compute_scale_max_label_placeholder :259-261
//   _compute_background_image           :264-267
//   _compute_background_image_url       :270-289
//   _compute_question_type              :292-295
//   _compute_question_ids               :298-304
//   _compute_page_id                    :307-319
//   _compute_save_as_email              :322-325
//   _compute_save_as_nickname           :328-331
//   _compute_validation_required        :334-337
//   _compute_allowed_triggering_question_ids :340-377
//   _compute_triggering_question_ids    :380-382
//   _compute_is_scored_question         :385-406
//   _onchange_validation_parameters     :409-424
//   _index                              :590-600
//   _update_time_limit_from_survey      :602-630
// Odoo tests: odoo-old/addons/survey/tests/test_survey.py,
// test_survey_compute_pages_questions.py

describe('defaultQuestionGet (default_get, :51-59)', () => {
  test('requested fields take the survey speed-rating values', () => {
    expect(
      defaultQuestionGet({
        fields: ['is_time_limited', 'time_limit'],
        surveySessionSpeedRating: true,
        surveySessionSpeedRatingTimeLimit: 60,
      }),
    ).toEqual({ isTimeLimited: true, timeLimit: 60 });
  });

  test('only requested fields, and only when the parent left them unset', () => {
    expect(
      defaultQuestionGet({
        fields: ['time_limit'],
        current: { isTimeLimited: false },
        surveySessionSpeedRating: true,
        surveySessionSpeedRatingTimeLimit: 60,
      }),
    ).toEqual({ timeLimit: 60 });
    expect(
      defaultQuestionGet({
        fields: ['is_time_limited'],
        current: { isTimeLimited: false },
        surveySessionSpeedRating: true,
        surveySessionSpeedRatingTimeLimit: 60,
      }),
    ).toEqual({});
  });
});

describe('checkQuestionTypeForPages (_check_question_type_for_pages, :237-243)', () => {
  test('pages must not have a question type', () => {
    expect(
      checkQuestionTypeForPages([
        { isPage: true, questionType: null, title: 'P1' },
        { isPage: false, questionType: 'text_box', title: 'Q1' },
      ]),
    ).toBeNull();
    expect(
      checkQuestionTypeForPages([
        { isPage: true, questionType: 'text_box', title: 'P1' },
        { isPage: true, questionType: 'simple_choice', title: 'P2' },
      ]),
    ).toBe('Question type should be empty for these pages: P1, P2');
  });
});

describe('placeholder and scale labels (:247-261)', () => {
  test('choice and matrix questions have no placeholder', () => {
    expect(
      computeQuestionPlaceholder({ questionType: 'simple_choice', questionPlaceholder: 'x' }),
    ).toBeNull();
    expect(
      computeQuestionPlaceholder({ questionType: 'multiple_choice', questionPlaceholder: 'x' }),
    ).toBeNull();
    expect(
      computeQuestionPlaceholder({ questionType: 'matrix', questionPlaceholder: 'x' }),
    ).toBeNull();
    expect(computeQuestionPlaceholder({ questionType: 'text_box', questionPlaceholder: 'x' })).toBe(
      'x',
    );
    expect(
      computeQuestionPlaceholder({ questionType: 'text_box', questionPlaceholder: null }),
    ).toBeNull();
  });

  test('scale placeholders show the bound', () => {
    expect(computeScaleMinLabelPlaceholder(0)).toBe('Label for 0');
    expect(computeScaleMaxLabelPlaceholder(10)).toBe('Label for 10');
  });
});

describe('background image computes (:264-289)', () => {
  test('only pages keep a background image', () => {
    expect(computeBackgroundImage({ isPage: true, backgroundImage: 'abc' })).toBe('abc');
    expect(computeBackgroundImage({ isPage: false, backgroundImage: 'abc' })).toBeNull();
  });

  test('the URL points at the section image or the survey image', () => {
    // Source-derived (no direct Odoo test): survey_question.py:270-289.
    const base = {
      surveyAccessToken: 'token',
      surveyBackgroundImageUrl: '/survey/token/get_background_image',
    };
    expect(
      computeBackgroundImageUrl({
        ...base,
        isPage: true,
        id: 1,
        backgroundImage: 'img',
        pageId: null,
        pageBackgroundImage: null,
      }),
    ).toBe('/survey/token/1/get_background_image');
    expect(
      computeBackgroundImageUrl({
        ...base,
        isPage: false,
        id: 2,
        backgroundImage: null,
        pageId: 5,
        pageBackgroundImage: 'img',
      }),
    ).toBe('/survey/token/5/get_background_image');
    expect(
      computeBackgroundImageUrl({
        ...base,
        isPage: true,
        id: 1,
        backgroundImage: null,
        pageId: null,
        pageBackgroundImage: null,
      }),
    ).toBe('/survey/token/get_background_image');
    expect(
      computeBackgroundImageUrl({
        ...base,
        isPage: false,
        id: 2,
        backgroundImage: null,
        pageId: null,
        pageBackgroundImage: null,
      }),
    ).toBe('/survey/token/get_background_image');
  });
});

describe('computeQuestionType (_compute_question_type, :292-295)', () => {
  test('pages have none, empty questions default to simple choice', () => {
    expect(computeQuestionType({ isPage: true, questionType: 'text_box' })).toBeNull();
    expect(computeQuestionType({ isPage: false, questionType: null })).toBe('simple_choice');
    expect(computeQuestionType({ isPage: false, questionType: 'scale' })).toBe('scale');
  });
});

describe('computeQuestionIds and computePageId (:298-319)', () => {
  // test_survey_compute_pages_questions.py:11-73: page_0 (sequence 1) with
  // five questions, page_1 (sequence 7) with four questions.
  const entries: QuestionOrderEntry[] = [
    { id: 1, isPage: true, pageId: null, sequence: 1 },
    { id: 2, isPage: false, pageId: 1, sequence: 2 },
    { id: 3, isPage: false, pageId: 1, sequence: 3 },
    { id: 4, isPage: false, pageId: 1, sequence: 4 },
    { id: 5, isPage: false, pageId: 1, sequence: 5 },
    { id: 6, isPage: false, pageId: 1, sequence: 6 },
    { id: 7, isPage: true, pageId: null, sequence: 7 },
    { id: 8, isPage: false, pageId: 7, sequence: 8 },
    { id: 9, isPage: false, pageId: 7, sequence: 9 },
    { id: 10, isPage: false, pageId: 7, sequence: 10 },
    { id: 11, isPage: false, pageId: 7, sequence: 11 },
  ];

  test('a page holds its questions; a question holds none', () => {
    expect(computeQuestionIds({ isPage: true, id: 1, questionAndPageIds: entries })).toEqual([
      2, 3, 4, 5, 6,
    ]);
    expect(computeQuestionIds({ isPage: true, id: 7, questionAndPageIds: entries })).toEqual([
      8, 9, 10, 11,
    ]);
    expect(computeQuestionIds({ isPage: false, id: 2, questionAndPageIds: entries })).toEqual([]);
  });

  test('the page of a question is the last page before it', () => {
    expect(computePageId({ isPage: false, id: 2, questionAndPageIds: entries })).toBe(1);
    expect(computePageId({ isPage: false, id: 6, questionAndPageIds: entries })).toBe(1);
    expect(computePageId({ isPage: false, id: 8, questionAndPageIds: entries })).toBe(7);
    expect(computePageId({ isPage: true, id: 7, questionAndPageIds: entries })).toBeNull();
  });

  test('moving a question past a page changes its page', () => {
    // test_survey_compute_pages_questions.py:70-73: page0_q2 (id 4) is moved
    // to sequence 12, after page_1 (sequence 7), and _compute_page_id gives
    // page_1.
    const moved = entries.map((entry) => (entry.id === 4 ? { ...entry, sequence: 12 } : entry));
    expect(computePageId({ isPage: false, id: 4, questionAndPageIds: moved })).toBe(7);
  });
});

describe('save-as and validation-required computes (:322-337)', () => {
  test('save as email needs a char box with email validation', () => {
    expect(
      computeSaveAsEmail({ questionType: 'char_box', validationEmail: true, saveAsEmail: true }),
    ).toBe(true);
    expect(
      computeSaveAsEmail({ questionType: 'char_box', validationEmail: false, saveAsEmail: true }),
    ).toBe(false);
    expect(
      computeSaveAsEmail({ questionType: 'text_box', validationEmail: true, saveAsEmail: true }),
    ).toBe(false);
  });

  test('save as nickname needs a char box', () => {
    expect(computeSaveAsNickname({ questionType: 'char_box', saveAsNickname: true })).toBe(true);
    expect(computeSaveAsNickname({ questionType: 'numerical_box', saveAsNickname: true })).toBe(
      false,
    );
  });

  test('validation is only required on the supported types', () => {
    expect(computeValidationRequired({ questionType: 'char_box', validationRequired: true })).toBe(
      true,
    );
    expect(
      computeValidationRequired({ questionType: 'numerical_box', validationRequired: true }),
    ).toBe(true);
    expect(computeValidationRequired({ questionType: 'date', validationRequired: true })).toBe(
      true,
    );
    expect(computeValidationRequired({ questionType: 'datetime', validationRequired: true })).toBe(
      true,
    );
    expect(computeValidationRequired({ questionType: 'text_box', validationRequired: true })).toBe(
      false,
    );
    expect(computeValidationRequired({ questionType: 'char_box', validationRequired: false })).toBe(
      false,
    );
  });
});

describe('QUESTION_DEFAULTS (field defaults)', () => {
  test('the question field defaults', () => {
    // survey_question.py:71,83,121,126-127,148-151
    expect(QUESTION_DEFAULTS).toEqual({
      sequence: 10,
      randomQuestionsCount: 1,
      matrixSubtype: 'simple',
      scaleMin: 0,
      scaleMax: 10,
      validationLengthMin: 0,
      validationLengthMax: 0,
      validationMinFloatValue: 0,
      validationMaxFloatValue: 0,
    });
  });
});
