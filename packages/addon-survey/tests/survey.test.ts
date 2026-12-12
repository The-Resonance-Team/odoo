import { describe, expect, test } from 'bun:test';

import {
  computeAnswerDurationAvg,
  computeHasConditionalQuestions,
  computeIsAttemptsLimited,
  computePageAndQuestionIds,
  computeScoringMaxObtainable,
  computeSessionShowLeaderboard,
  computeSurveyBackgroundImageUrl,
  computeSurveyStatistic,
  computeUsersCanSignup,
  defaultAccessToken,
  defaultSurveyGet,
  SURVEY_DEFAULTS,
} from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_survey.py (pinned
// 67611077d3ee), method line ranges in each describe.
// Odoo tests: odoo-old/addons/survey/tests/test_survey.py,
// test_survey_compute_pages_questions.py, test_survey_results.py.

describe('defaultAccessToken (_get_default_access_token, :29-30)', () => {
  test('the generated uuid is the token', () => {
    expect(defaultAccessToken(() => '0b9c6f2e-1f7a-4c1d-9a51-2f5c7d0e8b11')).toBe(
      '0b9c6f2e-1f7a-4c1d-9a51-2f5c7d0e8b11',
    );
  });
});

describe('defaultSurveyGet (default_get, :33-40)', () => {
  test('an empty requested title takes the context default name', () => {
    expect(
      defaultSurveyGet({ fields: ['title'], currentTitle: null, contextDefaultName: 'My survey' }),
    ).toEqual({ title: 'My survey' });
  });

  test('an existing title, a missing field or no context name leave it alone', () => {
    expect(
      defaultSurveyGet({
        fields: ['title'],
        currentTitle: 'Kept',
        contextDefaultName: 'My survey',
      }),
    ).toEqual({});
    expect(
      defaultSurveyGet({ fields: ['color'], currentTitle: null, contextDefaultName: 'My survey' }),
    ).toEqual({});
    expect(
      defaultSurveyGet({ fields: ['title'], currentTitle: null, contextDefaultName: null }),
    ).toEqual({});
  });
});

describe('computeSurveyBackgroundImageUrl (_compute_background_image_url, :214-217)', () => {
  test('only with both an image and a token', () => {
    expect(computeSurveyBackgroundImageUrl({ backgroundImage: 'img', accessToken: 'token' })).toBe(
      '/survey/token/get_background_image',
    );
    expect(
      computeSurveyBackgroundImageUrl({ backgroundImage: null, accessToken: 'token' }),
    ).toBeNull();
    expect(
      computeSurveyBackgroundImageUrl({ backgroundImage: 'img', accessToken: null }),
    ).toBeNull();
  });
});

describe('computeScoringMaxObtainable (_compute_scoring_max_obtainable, :224-230)', () => {
  test('the question score, or the positive suggested-answer scores', () => {
    // test_survey.py:718-730 (test_get_correct_answers) builds a scored survey
    // with one question per type (scores 1..5, choice answers positive).
    expect(
      computeScoringMaxObtainable([
        { answerScore: 1, suggestedAnswerScores: [] },
        { answerScore: 2, suggestedAnswerScores: [] },
        { answerScore: 3, suggestedAnswerScores: [] },
        { answerScore: 4, suggestedAnswerScores: [] },
        { answerScore: 5, suggestedAnswerScores: [] },
        { answerScore: 0, suggestedAnswerScores: [0, 0] },
      ]),
    ).toBe(15);
    expect(
      computeScoringMaxObtainable([{ answerScore: 0, suggestedAnswerScores: [1, -2, 4] }]),
    ).toBe(5);
  });
});

describe('computeUsersCanSignup (_compute_users_can_signup, :232-235)', () => {
  test('signup is only possible in the b2c scope', () => {
    expect(computeUsersCanSignup('b2c')).toBe(true);
    expect(computeUsersCanSignup('b2b')).toBe(false);
  });
});

describe('computeSurveyStatistic (_compute_survey_statistic, :238-262)', () => {
  test('read_group rows are folded per survey', () => {
    // Source-derived aggregation: no Odoo test asserts these survey fields.
    const [first, second] = computeSurveyStatistic(
      [1, 2],
      [
        { surveyId: 1, state: 'done', scoringPercentage: 50, scoringSuccess: true, count: 2 },
        {
          surveyId: 1,
          state: 'in_progress',
          scoringPercentage: 20,
          scoringSuccess: false,
          count: 1,
        },
        { surveyId: 2, state: 'done', scoringPercentage: 80, scoringSuccess: false, count: 1 },
      ],
    );
    expect(first).toEqual({
      surveyId: 1,
      answerCount: 3,
      answerDoneCount: 2,
      successCount: 2,
      answerScoreAvg: 70 / 3,
      successRatio: (2 / 3) * 100,
    });
    expect(second).toEqual({
      surveyId: 2,
      answerCount: 1,
      answerDoneCount: 1,
      successCount: 0,
      answerScoreAvg: 80,
      successRatio: 0,
    });
  });

  test('a survey without answers averages over 1', () => {
    const [only] = computeSurveyStatistic([9], []);
    expect(only).toEqual({
      surveyId: 9,
      answerCount: 0,
      answerDoneCount: 0,
      successCount: 0,
      answerScoreAvg: 0,
      successRatio: 0,
    });
  });
});

describe('computeAnswerDurationAvg (_compute_answer_duration_avg, :265-282)', () => {
  test('seconds become hours; a missing average is zero', () => {
    expect(computeAnswerDurationAvg(3600)).toBe(1);
    expect(computeAnswerDurationAvg(1800)).toBe(0.5);
    expect(computeAnswerDurationAvg(null)).toBe(0);
  });
});

describe('computePageAndQuestionIds (_compute_page_and_question_ids, :285-289)', () => {
  test('pages and questions are split', () => {
    // test_survey_compute_pages_questions.py:11-73: two pages and nine
    // questions.
    const ids: { id: number; isPage: boolean }[] = [
      { id: 1, isPage: true },
      { id: 2, isPage: false },
      { id: 3, isPage: false },
      { id: 4, isPage: false },
      { id: 5, isPage: false },
      { id: 6, isPage: false },
      { id: 7, isPage: true },
      { id: 8, isPage: false },
      { id: 9, isPage: false },
      { id: 10, isPage: false },
      { id: 11, isPage: false },
    ];
    expect(computePageAndQuestionIds(ids)).toEqual({
      pageIds: [1, 7],
      questionIds: [2, 3, 4, 5, 6, 8, 9, 10, 11],
      questionCount: 9,
    });
  });
});

describe('computeIsAttemptsLimited (_compute_is_attempts_limited, :292-297)', () => {
  const base = {
    isAttemptsLimited: true,
    accessMode: 'token',
    usersLoginRequired: false,
    hasTriggeringQuestions: false,
  };

  test('public surveys without login do not enforce attempts', () => {
    // test_survey.py:58-91 (test_answer_attempts_count) creates an attempts
    // limited survey; the common survey is public with login required.
    expect(
      computeIsAttemptsLimited({ ...base, accessMode: 'public', usersLoginRequired: false }),
    ).toBe(false);
    expect(
      computeIsAttemptsLimited({ ...base, accessMode: 'public', usersLoginRequired: true }),
    ).toBe(true);
    expect(computeIsAttemptsLimited(base)).toBe(true);
  });

  test('conditional questions disable the attempts limit', () => {
    // test_survey_flow_with_conditions.py:15-140 builds conditional questions.
    expect(computeIsAttemptsLimited({ ...base, hasTriggeringQuestions: true })).toBe(false);
    expect(computeIsAttemptsLimited({ ...base, isAttemptsLimited: false })).toBe(false);
  });
});

describe('computeSessionShowLeaderboard (_compute_session_show_leaderboard, :353-356)', () => {
  test('a scored survey with a nickname-saving question', () => {
    expect(
      computeSessionShowLeaderboard({
        scoringType: 'scoring_with_answers',
        saveAsNickname: [false, true],
      }),
    ).toBe(true);
    expect(
      computeSessionShowLeaderboard({ scoringType: 'no_scoring', saveAsNickname: [true] }),
    ).toBe(false);
    expect(
      computeSessionShowLeaderboard({ scoringType: 'scoring_with_answers', saveAsNickname: [] }),
    ).toBe(false);
  });
});

describe('computeHasConditionalQuestions (_compute_has_conditional_questions, :359-361)', () => {
  test('any triggering answer', () => {
    expect(computeHasConditionalQuestions([[], []])).toBe(false);
    expect(computeHasConditionalQuestions([[], [3]])).toBe(true);
  });
});

describe('SURVEY_DEFAULTS (field defaults)', () => {
  test('the survey field defaults', () => {
    // survey_survey.py:48,58,68,83,87,91,99,118,123,125
    expect(SURVEY_DEFAULTS).toEqual({
      surveyType: 'custom',
      color: 0,
      active: true,
      questionsLayout: 'page_per_question',
      questionsSelection: 'all',
      progressionMode: 'percent',
      accessMode: 'public',
      scoringSuccessMin: 80,
      attemptsLimit: 1,
      timeLimit: 10,
    });
  });
});
