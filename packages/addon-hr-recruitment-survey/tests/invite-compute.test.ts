import { describe, expect, test } from 'bun:test';

import {
  computeHasManyApplicants,
  computeHideUrl,
  computeInviteSurveyAccessMode,
  computeSingleSurveyId,
  computeSurveyStartUrl,
  computeSurveyUsersCanSignup,
  computeSurveyUsersLoginRequired,
  RECRUITMENT_INVITE_DEFAULTS,
} from '../index';

// Odoo 20 source:
// odoo-old/addons/hr_recruitment_survey/wizard/hr_recruitment_survey_invite.py
// :46-88. The addon ships no unit test for the computes; cases derive from the
// source.

describe('computeSingleSurveyId (_compute_single_survey, :46-52)', () => {
  test('exactly one survey gives its id', () => {
    expect(computeSingleSurveyId([5])).toBe(5);
  });

  test('no survey or several surveys give false', () => {
    // :49-52: if survey_ids and len == 1 else False
    expect(computeSingleSurveyId([])).toBeNull();
    expect(computeSingleSurveyId([5, 6])).toBeNull();
  });
});

describe('computeHasManyApplicants (_compute_has_many_applicants, :54-57)', () => {
  test('more than one applicant is true', () => {
    expect(computeHasManyApplicants([1, 2])).toBe(true);
  });

  test('zero or one applicant is false', () => {
    expect(computeHasManyApplicants([])).toBe(false);
    expect(computeHasManyApplicants([1])).toBe(false);
  });
});

describe('computeHideUrl (_compute_hide_url, :59-62)', () => {
  test('a single public survey shows the URL', () => {
    expect(computeHideUrl({ surveyAccessMode: 'public', surveyIds: [5] })).toBe(false);
  });

  test('a token survey hides the URL', () => {
    expect(computeHideUrl({ surveyAccessMode: 'token', surveyIds: [5] })).toBe(true);
  });

  test('several surveys hide the URL even when public', () => {
    expect(computeHideUrl({ surveyAccessMode: 'public', surveyIds: [5, 6] })).toBe(true);
  });
});

describe('computeInviteSurveyAccessMode (_compute_survey_access_mode, :64-70)', () => {
  test('a single survey keeps its access mode', () => {
    // :67-70
    expect(
      computeInviteSurveyAccessMode({ singleSurveyId: 5, singleSurveyAccessMode: 'public' }),
    ).toBe('public');
  });

  test('no single survey falls back to token', () => {
    // :66-68
    expect(
      computeInviteSurveyAccessMode({ singleSurveyId: null, singleSurveyAccessMode: 'public' }),
    ).toBe('token');
  });
});

describe('computeSurveyStartUrl (_compute_survey_start_url, :72-78)', () => {
  test('a single survey start URL is joined to the base URL', () => {
    // :75-78: urljoin(get_base_url(), get_start_url())
    expect(
      computeSurveyStartUrl({
        singleSurveyId: 5,
        baseUrl: 'https://example.com',
        startUrl: '/survey/start/token',
      }),
    ).toBe('https://example.com/survey/start/token');
  });

  test('no single survey gives false', () => {
    // :77-78
    expect(
      computeSurveyStartUrl({
        singleSurveyId: null,
        baseUrl: 'https://example.com',
        startUrl: '/survey/start/token',
      }),
    ).toBeNull();
  });
});

describe('survey user flags (:80-88)', () => {
  test('login is required when any survey requires it', () => {
    // :82-83: any(s.users_login_required for s in survey_ids)
    expect(computeSurveyUsersLoginRequired([])).toBe(false);
    expect(
      computeSurveyUsersLoginRequired([
        { usersLoginRequired: false },
        { usersLoginRequired: true },
      ]),
    ).toBe(true);
  });

  test('signup is allowed when any survey allows it', () => {
    // :87-88: any(s.users_can_signup for s in survey_ids)
    expect(computeSurveyUsersCanSignup([])).toBe(false);
    expect(computeSurveyUsersCanSignup([{ usersCanSignup: false }, { usersCanSignup: true }])).toBe(
      true,
    );
  });
});

describe('the invite field overrides (:29)', () => {
  test('survey_id is optional with a false default', () => {
    expect(RECRUITMENT_INVITE_DEFAULTS).toEqual({ surveyId: false, surveyRequired: false });
  });
});
