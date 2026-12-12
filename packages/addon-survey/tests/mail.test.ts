import { describe, expect, test } from 'bun:test';

import type { ParticipationInput } from '../mail';
import { planMarkDone, planParticipationMessages, planResend } from '../mail';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _mark_done                            :237-267
//   action_resend                         :181-194
//   _notify_new_participation_subscribers  :699-719
// Odoo cases: odoo-old/addons/survey/tests/test_survey.py
//   test_notify_subscribers :875-895
//   test_certification_flow :19-208 (certification mail and badge)

const participation = (values: Partial<ParticipationInput> = {}): ParticipationInput => ({
  rows: [
    { id: 1, surveyId: 10, surveyTitle: 'Test Survey', partnerDisplayName: 'Caroline Customer' },
    { id: 2, surveyId: 20, surveyTitle: 'Other Survey', partnerDisplayName: null },
  ],
  subtypeId: 5,
  isPublicUser: false,
  rootPartnerId: 1,
  userPartnerId: 2,
  followedSurveyIds: [10],
  ...values,
});

describe('planParticipationMessages (_notify_new_participation_subscribers, :699-719)', () => {
  test('only the followed surveys are notified (test_notify_subscribers)', () => {
    expect(planParticipationMessages(participation())).toEqual([
      {
        userInputId: 1,
        authorId: 2,
        body: 'Caroline Customer just participated in "Test Survey".',
        subtypeXmlid: 'survey.mt_survey_user_input_completed',
      },
    ]);
  });

  test('an anonymous participant posts the generic body', () => {
    expect(
      planParticipationMessages(
        participation({
          rows: [{ id: 1, surveyId: 10, surveyTitle: 'Test Survey', partnerDisplayName: null }],
        }),
      )[0]?.body,
    ).toBe('Someone just participated in "Test Survey".');
  });

  test('a public user posts as the root partner', () => {
    expect(planParticipationMessages(participation({ isPublicUser: true }))[0]?.authorId).toBe(1);
  });

  test('a missing subtype or no input posts nothing', () => {
    expect(planParticipationMessages(participation({ subtypeId: null }))).toEqual([]);
    expect(planParticipationMessages(participation({ rows: [] }))).toEqual([]);
    expect(planParticipationMessages(participation({ followedSurveyIds: [] }))).toEqual([]);
  });
});

describe('planResend (action_resend, :181-194)', () => {
  test('the partners and the emails of the answers without one', () => {
    expect(
      planResend({
        answers: [
          { partnerId: 1, email: 'a@x.com' },
          { partnerId: 1, email: 'a@x.com' },
          { partnerId: null, email: 'b@x.com' },
          { partnerId: null, email: null },
        ],
      }),
    ).toEqual({ existingMode: 'resend', partnerIds: [1], emails: 'b@x.com' });
  });
});

describe('planMarkDone (_mark_done, :237-267)', () => {
  const row = (values: Partial<Parameters<typeof planMarkDone>[0][number]>) => ({
    id: 1,
    certification: true,
    scoringSuccess: true,
    certificationMailTemplateId: 5,
    testEntry: false,
    certificationGiveBadge: true,
    certificationBadgeId: 7,
    inactiveConditionalQuestionIds: [3],
    ...values,
  });

  test('a successful certification sends its mail and gives its badge', () => {
    expect(planMarkDone([row({})])).toEqual({
      rows: [{ id: 1, sendCertificationMail: true, badgeId: 7, removePredefinedQuestionIds: [3] }],
      badgeIds: [7],
    });
  });

  test('a test entry gets the badge but no mail', () => {
    expect(planMarkDone([row({ testEntry: true })])).toEqual({
      rows: [{ id: 1, sendCertificationMail: false, badgeId: 7, removePredefinedQuestionIds: [3] }],
      badgeIds: [7],
    });
  });

  test('a failed or non-certification answer gets nothing', () => {
    expect(planMarkDone([row({ scoringSuccess: false })])).toEqual({
      rows: [
        { id: 1, sendCertificationMail: false, badgeId: null, removePredefinedQuestionIds: [3] },
      ],
      badgeIds: [],
    });
    expect(planMarkDone([row({ certification: false })]).badgeIds).toEqual([]);
  });

  test('a missing template or badge is not sent', () => {
    expect(
      planMarkDone([row({ certificationMailTemplateId: null, certificationBadgeId: null })]),
    ).toEqual({
      rows: [
        { id: 1, sendCertificationMail: false, badgeId: null, removePredefinedQuestionIds: [3] },
      ],
      badgeIds: [],
    });
  });
});
