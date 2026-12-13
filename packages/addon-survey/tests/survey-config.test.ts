import { describe, expect, test } from 'bun:test';

import {
  computeAllowedSurveyTypes,
  computeCertification,
  computeCertificationGiveBadge,
  computeScoringType,
  computeSessionAvailable,
  onchangeSurveyType,
  onchangeRestrictUserIds,
} from '../index';

describe('certification computes (:364-388)', () => {
  test('certification needs a scoring type', () => {
    expect(computeCertification({ certification: true, scoringType: 'no_scoring' })).toBe(false);
    expect(computeCertification({ certification: true, scoringType: 'scoring_with_answers' })).toBe(
      true,
    );
    expect(
      computeCertification({ certification: false, scoringType: 'scoring_with_answers' }),
    ).toBe(false);
  });

  test('a badge needs login and a certification', () => {
    expect(
      computeCertificationGiveBadge({
        certificationGiveBadge: true,
        usersLoginRequired: true,
        certification: true,
      }),
    ).toBe(true);
    expect(
      computeCertificationGiveBadge({
        certificationGiveBadge: true,
        usersLoginRequired: false,
        certification: true,
      }),
    ).toBe(false);
  });

  test('the scoring type default follows the certification', () => {
    expect(computeScoringType({ certification: true, scoringType: null })).toBe(
      'scoring_without_answers',
    );
    expect(computeScoringType({ certification: true, scoringType: 'no_scoring' })).toBe(
      'scoring_without_answers',
    );
    expect(computeScoringType({ certification: false, scoringType: null })).toBe('no_scoring');
    expect(computeScoringType({ certification: false, scoringType: 'scoring_with_answers' })).toBe(
      'scoring_with_answers',
    );
  });

  test('sessions are available for live and custom uncertified surveys', () => {
    expect(computeSessionAvailable({ surveyType: 'live_session', certification: false })).toBe(
      true,
    );
    expect(computeSessionAvailable({ surveyType: 'custom', certification: false })).toBe(true);
    expect(computeSessionAvailable({ surveyType: 'survey', certification: false })).toBe(false);
    expect(computeSessionAvailable({ surveyType: 'live_session', certification: true })).toBe(
      false,
    );
  });
});

describe('allowed types and the survey-type onchange (:391-426)', () => {
  test('only survey users get every survey type', () => {
    expect(computeAllowedSurveyTypes(true)).toEqual([
      'survey',
      'live_session',
      'assessment',
      'custom',
    ]);
    expect(computeAllowedSurveyTypes(false)).toEqual([]);
  });

  test('each survey type writes its defaults', () => {
    expect(onchangeSurveyType('survey')).toEqual({
      certification: false,
      isTimeLimited: false,
      scoringType: 'no_scoring',
    });
    expect(onchangeSurveyType('live_session')).toEqual({
      accessMode: 'public',
      isAttemptsLimited: false,
      isTimeLimited: false,
      progressionMode: 'percent',
      questionsLayout: 'page_per_question',
      questionsSelection: 'all',
      scoringType: 'scoring_with_answers',
      usersCanGoBack: false,
    });
    expect(onchangeSurveyType('assessment')).toEqual({
      accessMode: 'token',
      scoringType: 'scoring_with_answers',
    });
    expect(onchangeSurveyType('custom')).toEqual({});
  });
});

describe('onchangeRestrictUserIds (_onchange_restrict_user_ids, :436-446)', () => {
  test('the responsible user is added to the restricted users', () => {
    expect(
      onchangeRestrictUserIds({ restrictUserIds: [1, 2], userId: 3, isSurveyManager: false }),
    ).toEqual([1, 2, 3]);
  });

  test('a manager, an empty restriction or an already restricted user is left alone', () => {
    expect(
      onchangeRestrictUserIds({ restrictUserIds: [1, 2], userId: 3, isSurveyManager: true }),
    ).toEqual([1, 2]);
    expect(
      onchangeRestrictUserIds({ restrictUserIds: [], userId: 3, isSurveyManager: false }),
    ).toEqual([]);
    expect(
      onchangeRestrictUserIds({ restrictUserIds: [1, 3], userId: 3, isSurveyManager: false }),
    ).toEqual([1, 3]);
    expect(
      onchangeRestrictUserIds({ restrictUserIds: [1], userId: null, isSurveyManager: false }),
    ).toEqual([1]);
  });
});
