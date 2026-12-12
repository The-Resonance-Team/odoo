import { describe, expect, test } from 'bun:test';

import {
  checkScoringAfterPageAvailability,
  checkValidity,
  getNumberOfAttemptsLeft,
  getPrintUrl,
  getStartShortUrl,
  getStartUrl,
  hasAttemptsLeft,
  prepareChallengeCategory,
  prepareSurveyStatistics,
  getSupportedLangCodes,
} from '../index';
describe('checkScoringAfterPageAvailability (_check_scoring_after_page_availability, :449-455)', () => {
  test('going back is incompatible with after-page scoring', () => {
    expect(
      checkScoringAfterPageAvailability({
        scoringType: 'scoring_with_answers_after_page',
        usersCanGoBack: true,
        titles: ['Survey A', 'Survey B'],
      }),
    ).toBe(
      'Combining roaming and "Scoring with answers after each page" is not possible; please update the following surveys:\n- Survey A\n- Survey B',
    );
    expect(
      checkScoringAfterPageAvailability({
        scoringType: 'scoring_with_answers_after_page',
        usersCanGoBack: false,
        titles: ['Survey A'],
      }),
    ).toBeNull();
  });
});

describe('attempts helpers (:674-704)', () => {
  test('attempts are only enforced outside public no-login surveys', () => {
    expect(
      hasAttemptsLeft({
        accessMode: 'public',
        usersLoginRequired: false,
        isAttemptsLimited: true,
        attemptsLeft: 0,
      }),
    ).toBe(true);
    expect(
      hasAttemptsLeft({
        accessMode: 'public',
        usersLoginRequired: true,
        isAttemptsLimited: true,
        attemptsLeft: 0,
      }),
    ).toBe(false);
    expect(
      hasAttemptsLeft({
        accessMode: 'token',
        usersLoginRequired: false,
        isAttemptsLimited: true,
        attemptsLeft: 2,
      }),
    ).toBe(true);
    expect(
      hasAttemptsLeft({
        accessMode: 'token',
        usersLoginRequired: false,
        isAttemptsLimited: false,
        attemptsLeft: 0,
      }),
    ).toBe(true);
  });

  test('attempts left is the limit minus the done answers', () => {
    // test_survey.py:58-91: a limit of 4 with 4 done attempts leaves none.
    expect(getNumberOfAttemptsLeft({ attemptsLimit: 4, doneCount: 4 })).toBe(0);
    expect(getNumberOfAttemptsLeft({ attemptsLimit: 4, doneCount: 3 })).toBe(1);
  });
});

describe('checkValidity (check_validity, :1037-1055)', () => {
  const base = {
    questionCount: 1,
    scoringType: 'no_scoring' as const,
    scoringMaxObtainable: 0,
    questionsLayout: 'page_per_question' as const,
    pageIds: [1],
    pageQuestionIds: [[2]],
    active: true,
  };

  test('no questions', () => {
    expect(checkValidity({ ...base, questionCount: 0 })).toBe(
      'You cannot send an invitation for a survey that has no questions.',
    );
  });

  test('a scored survey needs points', () => {
    expect(checkValidity({ ...base, scoringType: 'scoring_with_answers' })).toBe(
      'A scored survey needs at least one question that gives points.\nPlease check answers and their scores.',
    );
    expect(
      checkValidity({ ...base, scoringType: 'scoring_with_answers', scoringMaxObtainable: 5 }),
    ).toBeNull();
  });

  test('the section layout needs non-empty sections', () => {
    expect(checkValidity({ ...base, questionsLayout: 'page_per_section', pageIds: [] })).toBe(
      'You cannot send an invitation for a "One page per section" survey if the survey has no sections.',
    );
    expect(
      checkValidity({ ...base, questionsLayout: 'page_per_section', pageQuestionIds: [[]] }),
    ).toBe(
      'You cannot send an invitation for a "One page per section" survey if the survey only contains empty sections.',
    );
  });

  test('a closed survey cannot send invitations', () => {
    expect(checkValidity({ ...base, active: false })).toBe(
      'You cannot send invitations for closed surveys.',
    );
  });
});

describe('URL helpers (:1190-1203)', () => {
  test('start, short and print URLs', () => {
    expect(getStartUrl('token')).toBe('/survey/start/token');
    expect(getStartShortUrl('abcdefgh')).toBe('/s/abcdef');
    expect(getPrintUrl('token')).toBe('/survey/print/token');
  });
});

describe('prepareSurveyStatistics (_prepare_statistics, :1205-1239)', () => {
  test('the success rate is rounded to one decimal', () => {
    expect(
      prepareSurveyStatistics(
        [
          { scoringSuccess: true, count: 3 },
          { scoringSuccess: false, count: 1 },
        ],
        4,
      ),
    ).toEqual({
      globalSuccessRate: 75,
      countAll: 4,
      countFinished: 4,
      countFailed: 1,
      countPassed: 3,
    });
    expect(
      prepareSurveyStatistics(
        [
          { scoringSuccess: true, count: 2 },
          { scoringSuccess: false, count: 1 },
        ],
        3,
      ).globalSuccessRate,
    ).toBe(66.7);
  });

  test('no answers means a zero rate', () => {
    expect(prepareSurveyStatistics([], 0)).toEqual({
      globalSuccessRate: 0,
      countAll: 0,
      countFinished: 0,
      countFailed: 0,
      countPassed: 0,
    });
  });

  test('an exact half rounds to even, as Python round does', () => {
    // Source-derived: Python round(0.25, 1) == 0.2 (half to even).
    expect(
      prepareSurveyStatistics(
        [
          { scoringSuccess: true, count: 1 },
          { scoringSuccess: false, count: 399 },
        ],
        400,
      ).globalSuccessRate,
    ).toBe(0.2);
  });
});

describe('prepareChallengeCategory (_prepare_challenge_category, :1241-1242)', () => {
  test('the certification category', () => {
    expect(prepareChallengeCategory()).toBe('certification');
  });
});

describe('getSupportedLangCodes (_get_supported_lang_codes, :1325-1327)', () => {
  test('the selected languages, or every installed one', () => {
    expect(
      getSupportedLangCodes({ langCodes: ['en_US', 'fr_FR'], installedLangCodes: ['en_US'] }),
    ).toEqual(['en_US', 'fr_FR']);
    expect(
      getSupportedLangCodes({ langCodes: [], installedLangCodes: ['en_US', 'fr_FR'] }),
    ).toEqual(['en_US', 'fr_FR']);
  });
});
