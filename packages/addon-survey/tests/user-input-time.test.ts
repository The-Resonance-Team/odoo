import { describe, expect, test } from 'bun:test';

import { computeQuestionTimeLimitReached, computeSurveyTimeLimitReached } from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _compute_survey_time_limit_reached   :94-107
//   _compute_question_time_limit_reached :109-124
// Odoo cases: odoo-old/addons/survey/tests/test_survey.py
//   test_survey_time_limits_results :1002-1047 (time-limited survey and question)
// The boundary is derived from the source: now >= start + limit.

describe('computeSurveyTimeLimitReached (_compute_survey_time_limit_reached, :94-107)', () => {
  const start = new Date('2023-07-07T12:00:00Z');
  const base = {
    isSessionAnswer: false,
    startDatetime: start,
    isTimeLimited: true,
    timeLimit: 60,
  };

  test('the limit is reached at the boundary', () => {
    expect(computeSurveyTimeLimitReached({ ...base, now: new Date('2023-07-07T12:59:59Z') })).toBe(
      false,
    );
    expect(computeSurveyTimeLimitReached({ ...base, now: new Date('2023-07-07T13:00:00Z') })).toBe(
      true,
    );
  });

  test('a session answer, an unlimited survey or no start never reaches it', () => {
    expect(
      computeSurveyTimeLimitReached({
        ...base,
        isSessionAnswer: true,
        now: new Date('2023-07-08T12:00:00Z'),
      }),
    ).toBe(false);
    expect(
      computeSurveyTimeLimitReached({
        ...base,
        isTimeLimited: false,
        now: new Date('2023-07-08T12:00:00Z'),
      }),
    ).toBe(false);
    expect(
      computeSurveyTimeLimitReached({
        ...base,
        startDatetime: null,
        now: new Date('2023-07-08T12:00:00Z'),
      }),
    ).toBe(false);
  });
});

describe('computeQuestionTimeLimitReached (_compute_question_time_limit_reached, :109-124)', () => {
  const start = new Date('2023-07-07T12:00:00Z');
  const base = {
    isSessionAnswer: true,
    sessionQuestionStartTime: start,
    sessionQuestionIsTimeLimited: true,
    sessionQuestionTimeLimit: 30,
  };

  test('the question limit is in seconds and inclusive', () => {
    expect(
      computeQuestionTimeLimitReached({ ...base, now: new Date('2023-07-07T12:00:29Z') }),
    ).toBe(false);
    expect(
      computeQuestionTimeLimitReached({ ...base, now: new Date('2023-07-07T12:00:30Z') }),
    ).toBe(true);
  });

  test('outside a session answer or without a question start it is false', () => {
    expect(
      computeQuestionTimeLimitReached({
        ...base,
        isSessionAnswer: false,
        now: new Date('2023-07-08T12:00:00Z'),
      }),
    ).toBe(false);
    expect(
      computeQuestionTimeLimitReached({
        ...base,
        sessionQuestionStartTime: null,
        now: new Date('2023-07-08T12:00:00Z'),
      }),
    ).toBe(false);
  });
});
