import { describe, expect, test } from 'bun:test';
import {
  checkSurveysScoringAfterPageAvailability,
  checkSurveyScoringValidity,
  computeCertification,
  computeGlobalSuccessStatistics,
  computeScoringMaxObtainable,
  computeScoringSuccess,
  computeScoringType,
  computeScoringValues,
  computeSessionShowLeaderboardFromFlags,
  type ScoringQuestion,
} from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py and
// survey_survey.py (pinned 67611077d3ee). Odoo cases:
// odoo-old/addons/survey/tests/test_survey.py and test_certification_flow.py.

function question(overrides: Partial<ScoringQuestion> = {}): ScoringQuestion {
  return {
    questionType: 'simple_choice',
    isScoredQuestion: true,
    answerScore: 0,
    suggestedAnswerScores: [],
    ...overrides,
  };
}

describe('computeScoringValues', () => {
  test('a simple choice counts its best positive answer', () => {
    // test_survey.py test_partial_scores_simple_choice: scores 1, 4 and -4;
    // selecting the 4 point answer gives 100% and passes at 90.
    const values = computeScoringValues({
      predefinedQuestions: [question({ suggestedAnswerScores: [1, 4, -4] })],
      lineScores: [4],
    });
    expect(values).toEqual({ scoringPercentage: 100, scoringTotal: 4 });
    expect(
      computeScoringSuccess({ scoringPercentage: values.scoringPercentage, scoringSuccessMin: 90 }),
    ).toBe(true);
  });

  test('a multiple choice counts the sum of its positive answers', () => {
    // test_certification_flow.py:133: 7 earned of 8 possible is 87.5%.
    const values = computeScoringValues({
      predefinedQuestions: [
        question({ suggestedAnswerScores: [2] }),
        question({ suggestedAnswerScores: [2] }),
        question({ questionType: 'multiple_choice', suggestedAnswerScores: [1, 1, 1, 1, -1] }),
      ],
      lineScores: [2, 2, 3],
    });
    expect(values).toEqual({ scoringPercentage: 87.5, scoringTotal: 7 });
  });

  test('a scored simple answer counts the question score', () => {
    const values = computeScoringValues({
      predefinedQuestions: [
        question({ questionType: 'numerical_box', answerScore: 3 }),
        question({ questionType: 'char_box', isScoredQuestion: false, answerScore: 9 }),
      ],
      lineScores: [3],
    });
    expect(values.scoringPercentage).toBe(100);
  });

  test('no possible score resets both values', () => {
    const values = computeScoringValues({
      predefinedQuestions: [question({ suggestedAnswerScores: [0, -2] })],
      lineScores: [5],
    });
    expect(values).toEqual({ scoringPercentage: 0, scoringTotal: 0 });
  });

  test('a non-positive percentage is zero but the total is kept', () => {
    const values = computeScoringValues({
      predefinedQuestions: [question({ suggestedAnswerScores: [4] })],
      lineScores: [-1],
    });
    expect(values).toEqual({ scoringPercentage: 0, scoringTotal: -1 });
  });

  test('one third is rounded to two decimals', () => {
    // survey_user_input.py:87 uses Python round(percentage, 2).
    const values = computeScoringValues({
      predefinedQuestions: [question({ suggestedAnswerScores: [3] })],
      lineScores: [1],
    });
    expect(values.scoringPercentage).toBe(33.33);
  });

  test('the rounding is half to even, not half up', () => {
    // Python round(0.125, 2) is 0.12; Math.round would give 0.13.
    const values = computeScoringValues({
      predefinedQuestions: [question({ suggestedAnswerScores: [8] })],
      lineScores: [0.01],
    });
    expect(values.scoringPercentage).toBe(0.12);
  });
});

describe('computeScoringSuccess', () => {
  test('the required score is inclusive', () => {
    expect(computeScoringSuccess({ scoringPercentage: 80, scoringSuccessMin: 80 })).toBe(true);
    expect(computeScoringSuccess({ scoringPercentage: 79.99, scoringSuccessMin: 80 })).toBe(false);
  });
});

describe('computeScoringMaxObtainable', () => {
  test('a question score wins, else the positive answers', () => {
    // survey_survey.py:224-230. No direct Odoo test.
    expect(
      computeScoringMaxObtainable([
        { answerScore: 0, suggestedAnswerScores: [1, 4, -4] },
        { answerScore: 3, suggestedAnswerScores: [10] },
        { answerScore: 0, suggestedAnswerScores: [0, -1] },
      ]),
    ).toBe(8);
  });
});

describe('computeScoringType and computeCertification', () => {
  test('a certification is scored without answers', () => {
    // survey_survey.py:378-383.
    expect(computeScoringType({ certification: true, scoringType: 'no_scoring' })).toBe(
      'scoring_without_answers',
    );
    expect(computeScoringType({ certification: true, scoringType: null })).toBe(
      'scoring_without_answers',
    );
  });

  test('unset is no scoring, a set type is kept', () => {
    expect(computeScoringType({ certification: false, scoringType: null })).toBe('no_scoring');
    expect(computeScoringType({ certification: false, scoringType: 'scoring_with_answers' })).toBe(
      'scoring_with_answers',
    );
  });

  test('no scoring clears the certification', () => {
    // survey_survey.py:364-367.
    expect(computeCertification({ certification: true, scoringType: 'no_scoring' })).toBe(false);
    expect(computeCertification({ certification: true, scoringType: 'scoring_with_answers' })).toBe(
      true,
    );
    expect(
      computeCertification({ certification: false, scoringType: 'scoring_with_answers' }),
    ).toBe(false);
  });
});

describe('computeSessionShowLeaderboard', () => {
  test('needs a scoring survey and a nickname question', () => {
    // survey_survey.py:353-356; test_survey.py test_survey_session_leaderboard.
    expect(
      computeSessionShowLeaderboardFromFlags({
        scoringType: 'scoring_with_answers',
        saveAsNicknameFlags: [false, true],
      }),
    ).toBe(true);
    expect(
      computeSessionShowLeaderboardFromFlags({
        scoringType: 'no_scoring',
        saveAsNicknameFlags: [true],
      }),
    ).toBe(false);
    expect(
      computeSessionShowLeaderboardFromFlags({
        scoringType: 'scoring_with_answers',
        saveAsNicknameFlags: [],
      }),
    ).toBe(false);
  });
});

describe('checkScoringAfterPageAvailability', () => {
  test('lists every failing survey', () => {
    // survey_survey.py:449-455. Odoo raises ValidationError.
    expect(
      checkSurveysScoringAfterPageAvailability([
        { scoringType: 'scoring_with_answers_after_page', usersCanGoBack: true, title: 'A' },
        { scoringType: 'scoring_with_answers_after_page', usersCanGoBack: false, title: 'B' },
        { scoringType: 'scoring_with_answers_after_page', usersCanGoBack: true, title: 'C' },
      ]),
    ).toBe(
      'Combining roaming and "Scoring with answers after each page" is not possible; ' +
        'please update the following surveys:\n- A\n- C',
    );
  });

  test('passes when nothing combines roaming and after-page scoring', () => {
    expect(
      checkSurveysScoringAfterPageAvailability([
        { scoringType: 'scoring_with_answers', usersCanGoBack: true, title: 'A' },
      ]),
    ).toBeNull();
  });
});

describe('checkSurveyScoringValidity', () => {
  test('a scored survey needs points', () => {
    // survey_survey.py:1043-1045 (check_validity).
    expect(
      checkSurveyScoringValidity({ scoringType: 'scoring_with_answers', scoringMaxObtainable: 0 }),
    ).toBe(
      'A scored survey needs at least one question that gives points.\nPlease check answers and their scores.',
    );
    expect(
      checkSurveyScoringValidity({ scoringType: 'scoring_with_answers', scoringMaxObtainable: 1 }),
    ).toBeNull();
    expect(
      checkSurveyScoringValidity({ scoringType: 'no_scoring', scoringMaxObtainable: 0 }),
    ).toBeNull();
  });
});

describe('computeGlobalSuccessStatistics', () => {
  test('the success rate is one decimal and zero without answers', () => {
    // survey_survey.py:1205-1234 (_prepare_statistics).
    expect(
      computeGlobalSuccessStatistics({ successCount: 2, failedCount: 1, completedCount: 3 }),
    ).toEqual({
      globalSuccessRate: 66.7,
      countAll: 3,
      countFinished: 3,
      countFailed: 1,
      countPassed: 2,
    });
    expect(
      computeGlobalSuccessStatistics({ successCount: 0, failedCount: 0, completedCount: 0 })
        .globalSuccessRate,
    ).toBe(0);
  });
});
