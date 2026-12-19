import { describe, expect, test } from 'bun:test';

import { planChallengeCategoryWrites, prepareSlideChallengeCategory } from '../index';
import type { CertificationSurveyRef } from '../index';

// Odoo 20 source: odoo-old/addons/website_slides_survey/models/slide_slide.py
//   _ensure_challenge_category :121-130
// and odoo-old/addons/website_slides_survey/models/survey_survey.py
//   _prepare_challenge_category :73-75.

function survey(...challengeIds: bigint[]): CertificationSurveyRef {
  return { certificationBadgeChallengeIds: challengeIds };
}

describe('prepareSlideChallengeCategory (_prepare_challenge_category, survey_survey.py:73-75)', () => {
  test('a survey linked to a slide belongs to the slides badge list', () => {
    expect(prepareSlideChallengeCategory(true)).toBe('slides');
  });

  test('a survey without slides stays in the certification list', () => {
    expect(prepareSlideChallengeCategory(false)).toBe('certification');
  });
});

describe('planChallengeCategoryWrites (_ensure_challenge_category, slide_slide.py:121-130)', () => {
  test('old surveys are reset and current surveys move to slides', () => {
    expect(
      planChallengeCategoryWrites({
        oldSurveys: [survey(1n, 2n)],
        currentSurveys: [survey(3n)],
      }),
    ).toEqual({ resetToCertification: [1n, 2n], setToSlides: [3n] });
  });

  test('the mapped challenge ids are deduplicated in first occurrence order', () => {
    expect(
      planChallengeCategoryWrites({
        oldSurveys: [survey(2n, 1n), survey(1n)],
        currentSurveys: [survey(4n), survey(4n, 5n)],
      }),
    ).toEqual({ resetToCertification: [2n, 1n], setToSlides: [4n, 5n] });
  });

  test('an unlink only resets, and no survey means no write', () => {
    expect(planChallengeCategoryWrites({ oldSurveys: [survey(7n)], unlink: true })).toEqual({
      resetToCertification: [7n],
      setToSlides: [],
    });
    expect(planChallengeCategoryWrites({})).toEqual({
      resetToCertification: [],
      setToSlides: [],
    });
  });
});
