// Pure parts of the certification badge challenge category.
// Source: odoo-old/addons/website_slides_survey/models/slide_slide.py
//   _ensure_challenge_category :121-130
// and odoo-old/addons/website_slides_survey/models/survey_survey.py
//   _prepare_challenge_category :73-75
// The writes stay in the caller.

export type ChallengeCategory = 'slides' | 'certification';

/**
 * `_prepare_challenge_category` (survey_survey.py:73-75): a survey linked to
 * at least one slide appears under the slides badge list, otherwise under the
 * certification list.
 */
export function prepareSlideChallengeCategory(hasSlideForSurvey: boolean): ChallengeCategory {
  return hasSlideForSurvey ? 'slides' : 'certification';
}

/** The challenge ids a survey reaches through its certification badge. */
export interface CertificationSurveyRef {
  /** `survey.certification_badge_id.challenge_ids`, in recordset order. */
  readonly certificationBadgeChallengeIds: readonly bigint[];
}

export interface ChallengeCategoryPlan {
  /** Challenges written to 'certification' first (slide_slide.py:125-127). */
  readonly resetToCertification: readonly bigint[];
  /** Challenges written to 'slides' afterwards (:128-130). */
  readonly setToSlides: readonly bigint[];
}

/** The recordset union of a mapped field: deduplicated, first occurrence order. */
function unionChallengeIds(surveys: readonly CertificationSurveyRef[]): bigint[] {
  const challengeIds: bigint[] = [];
  for (const survey of surveys) {
    for (const challengeId of survey.certificationBadgeChallengeIds) {
      if (!challengeIds.includes(challengeId)) {
        challengeIds.push(challengeId);
      }
    }
  }
  return challengeIds;
}

/**
 * `_ensure_challenge_category` (slide_slide.py:121-130): when slides lose a
 * survey, that survey's certification badge challenges return to the
 * 'certification' category; unless the slides are being unlinked, the current
 * surveys' challenges move to 'slides'. The caller passes the surveys of the
 * create/write/unlink trigger: create has no old survey, write passes the
 * `old - new` difference and unlink passes `unlink: true`.
 */
export function planChallengeCategoryWrites(values: {
  readonly oldSurveys?: readonly CertificationSurveyRef[];
  readonly currentSurveys?: readonly CertificationSurveyRef[];
  readonly unlink?: boolean;
}): ChallengeCategoryPlan {
  return {
    resetToCertification: unionChallengeIds(values.oldSurveys ?? []),
    setToSlides: values.unlink ? [] : unionChallengeIds(values.currentSurveys ?? []),
  };
}
