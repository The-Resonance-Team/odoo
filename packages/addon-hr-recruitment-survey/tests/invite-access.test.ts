import { describe, expect, test } from 'bun:test';

import {
  buildInviteSearchDomain,
  computeAccessibleByCurrentUser,
  computeAccessibleByInterviewerUser,
  computeAccessibleSurveyIdsByCurrentUser,
  computeAccessibleSurveyIdsByInterviewer,
  computeAllSurveysAreRecruitment,
  computeInviteIdsWithSurveyOutside,
  computeRecruitmentSurveyIds,
  planPartnersAccessCheck,
  planRecruitmentEmailsOnchange,
} from '../index';

// Odoo 20 source:
// odoo-old/addons/hr_recruitment_survey/wizard/hr_recruitment_survey_invite.py
// :90-301. Odoo tests: tests/test_recruitment_survey.py (test_send_survey,
// test_bulk_send_surveys) exercise the access rules through the ORM.

describe('planPartnersAccessCheck (_partners_access, :90-118)', () => {
  test('a login-only survey refuses partners without a user', () => {
    // :92-94: applicants with users_login_required and not users_can_signup.
    // :113-117: UserError listing the partners with no user.
    expect(
      planPartnersAccessCheck({
        applicants: [
          { partnerId: 1, surveyUsersLoginRequired: true, surveyUsersCanSignup: false },
          { partnerId: 2, surveyUsersLoginRequired: true, surveyUsersCanSignup: false },
          { partnerId: 3, surveyUsersLoginRequired: false, surveyUsersCanSignup: false },
        ],
        partners: [
          { id: 1, name: 'Spyro', userIds: [] },
          { id: 2, name: 'Cynder', userIds: [9] },
          { id: 3, name: 'Ignitus', userIds: [] },
        ],
      }),
    ).toBe(
      'The following recipients have no user account: Spyro. You should create user accounts for them or allow external signup in configuration.',
    );
  });

  test('several unlinked partners are comma joined in partner order', () => {
    expect(
      planPartnersAccessCheck({
        applicants: [
          { partnerId: 1, surveyUsersLoginRequired: true, surveyUsersCanSignup: false },
          { partnerId: 2, surveyUsersLoginRequired: true, surveyUsersCanSignup: false },
        ],
        partners: [
          { id: 1, name: 'Spyro', userIds: [] },
          { id: 2, name: 'Cynder', userIds: [] },
        ],
      }),
    ).toContain('Spyro, Cynder');
  });

  test('signup allowed or no login required gives no error', () => {
    // :96-111 only searches when the map is non empty; the domain checks
    // user_ids = False.
    expect(
      planPartnersAccessCheck({
        applicants: [{ partnerId: 1, surveyUsersLoginRequired: true, surveyUsersCanSignup: true }],
        partners: [{ id: 1, name: 'Spyro', userIds: [] }],
      }),
    ).toBeNull();
    expect(
      planPartnersAccessCheck({
        applicants: [
          { partnerId: 1, surveyUsersLoginRequired: false, surveyUsersCanSignup: false },
        ],
        partners: [{ id: 1, name: 'Spyro', userIds: [] }],
      }),
    ).toBeNull();
  });

  test('no applicant and no partner gives no error', () => {
    expect(planPartnersAccessCheck({ applicants: [], partners: [] })).toBeNull();
  });
});

describe('planRecruitmentEmailsOnchange (_onchange_emails, :128-148)', () => {
  test('without a single survey the text is untouched', () => {
    // :130-131: if not single_survey_id or not emails: return
    expect(
      planRecruitmentEmailsOnchange({ singleSurvey: null, emailsText: 'not-an-email' }),
    ).toEqual({ emails: 'not-an-email', error: null });
  });

  test('empty emails are untouched', () => {
    expect(
      planRecruitmentEmailsOnchange({
        singleSurvey: { usersLoginRequired: true, usersCanSignup: false },
        emailsText: null,
      }),
    ).toEqual({ emails: null, error: null });
  });

  test('a login-only survey refuses external emails', () => {
    // :132-133
    expect(
      planRecruitmentEmailsOnchange({
        singleSurvey: { usersLoginRequired: true, usersCanSignup: false },
        emailsText: 'jane@example.com',
      }),
    ).toEqual({
      emails: null,
      error:
        'This survey does not allow external people to participate. You should create user accounts or update survey access mode accordingly.',
    });
  });

  test('valid emails are formatted, de-duplicated and newline joined', () => {
    // :135-141: set(emails_split.split(...)), email_split_and_format, extend.
    // :148: self.emails = '\n'.join(valid)
    expect(
      planRecruitmentEmailsOnchange({
        singleSurvey: { usersLoginRequired: false, usersCanSignup: false },
        emailsText: 'jane@example.com\nJane Doe <jane@example.com>\njane@example.com',
      }),
    ).toEqual({
      emails: 'jane@example.com\n"Jane Doe" <jane@example.com>',
      error: null,
    });
  });

  test('invalid emails are reported one per line', () => {
    // :142-147
    expect(
      planRecruitmentEmailsOnchange({
        singleSurvey: { usersLoginRequired: false, usersCanSignup: false },
        emailsText: 'jane@example.com\nnot-an-email\nalso-bad',
      }),
    ).toEqual({
      emails: null,
      error: 'The following emails you just entered are invalid:\nnot-an-email\nalso-bad',
    });
  });
});

describe('access computes (:210-237)', () => {
  test('a survey is accessible when unrestricted or restricted to the user', () => {
    // :213-216: all(not restrict_user_ids or current_user in restrict_user_ids)
    expect(computeAccessibleByCurrentUser([], 7)).toBe(true);
    expect(computeAccessibleByCurrentUser([{ restrictUserIds: [] }], 7)).toBe(true);
    expect(computeAccessibleByCurrentUser([{ restrictUserIds: [7, 8] }], 7)).toBe(true);
    expect(computeAccessibleByCurrentUser([{ restrictUserIds: [8] }], 7)).toBe(false);
  });

  test('all surveys are recruitment, Python all() on an empty list is true', () => {
    // :222-224
    expect(computeAllSurveysAreRecruitment([])).toBe(true);
    expect(computeAllSurveysAreRecruitment(['recruitment', 'recruitment'])).toBe(true);
    expect(computeAllSurveysAreRecruitment(['recruitment', 'custom'])).toBe(false);
  });

  test('the interviewer must interview the job or one of its applications', () => {
    // :230-236: all(any(current_user in (job.interviewer_ids |
    // job.application_ids.interviewer_ids) for job in survey.hr_job_ids))
    expect(computeAccessibleByInterviewerUser([], 7)).toBe(true);
    expect(
      computeAccessibleByInterviewerUser(
        [{ jobs: [{ interviewerIds: [7], applicationInterviewerIds: [] }] }],
        7,
      ),
    ).toBe(true);
    expect(
      computeAccessibleByInterviewerUser(
        [{ jobs: [{ interviewerIds: [], applicationInterviewerIds: [7] }] }],
        7,
      ),
    ).toBe(true);
    expect(
      computeAccessibleByInterviewerUser(
        [{ jobs: [{ interviewerIds: [8], applicationInterviewerIds: [] }] }],
        7,
      ),
    ).toBe(false);
    expect(computeAccessibleByInterviewerUser([{ jobs: [] }], 7)).toBe(false);
  });
});

describe('search helpers (:239-301)', () => {
  test('invites with any survey outside the allowed set match', () => {
    // :246-253 etc: survey_ids != False and any(id not in allowed)
    expect(
      computeInviteIdsWithSurveyOutside({
        invites: [
          { id: 1, surveyIds: [5, 6] },
          { id: 2, surveyIds: [5] },
          { id: 3, surveyIds: [] },
        ],
        allowedSurveyIds: [5],
      }),
    ).toEqual([1]);
  });

  test('the domain excludes matches for a true value and includes them for false', () => {
    // :256-257: [('id', 'not in', ...)] if value else [('id', 'in', ...)]
    expect(buildInviteSearchDomain({ operator: 'in', matchingIds: [1, 2], value: true })).toEqual([
      ['id', 'not in', [1, 2]],
    ]);
    expect(buildInviteSearchDomain({ operator: 'in', matchingIds: [1, 2], value: false })).toEqual([
      ['id', 'in', [1, 2]],
    ]);
  });

  test('another operator is NotImplemented', () => {
    // :240-241, :260-261, :276-277
    expect(buildInviteSearchDomain({ operator: '=', matchingIds: [], value: true })).toBeNull();
  });

  test('accessible survey ids for the current user', () => {
    // :248-252: restrict_user_ids = False or any id = current user
    expect(
      computeAccessibleSurveyIdsByCurrentUser(
        [
          { id: 1, restrictUserIds: [] },
          { id: 2, restrictUserIds: [7] },
          { id: 3, restrictUserIds: [8] },
        ],
        7,
      ),
    ).toEqual([1, 2]);
  });

  test('recruitment survey ids', () => {
    // :264-267: survey_type = 'recruitment'
    expect(
      computeRecruitmentSurveyIds([
        { id: 1, surveyType: 'recruitment' },
        { id: 2, surveyType: 'custom' },
        { id: 3, surveyType: 'recruitment' },
      ]),
    ).toEqual([1, 3]);
  });

  test('survey ids reachable by an interviewer', () => {
    // :282-296: applications interviewed by the user, then jobs where the
    // user interviews or whose application does, then their surveys.
    expect(
      computeAccessibleSurveyIdsByInterviewer({
        userId: 7,
        applications: [
          { id: 1, interviewerIds: [7] },
          { id: 2, interviewerIds: [] },
        ],
        jobs: [
          { id: 10, interviewerIds: [], applicationIds: [1] },
          { id: 11, interviewerIds: [7], applicationIds: [] },
          { id: 12, interviewerIds: [], applicationIds: [2] },
        ],
        surveys: [
          { id: 100, jobIds: [10] },
          { id: 101, jobIds: [11] },
          { id: 102, jobIds: [12] },
          { id: 103, jobIds: [99] },
        ],
      }),
    ).toEqual([100, 101]);
  });
});
