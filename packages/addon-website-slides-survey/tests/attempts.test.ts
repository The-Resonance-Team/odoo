import { describe, expect, test } from 'bun:test';

import { planFailedAttempts, planSlidePartnerDetach } from '../index';
import type { FailedAttemptInput } from '../index';

// Odoo 20 sources:
//   odoo-old/addons/website_slides_survey/models/survey_user.py:27-63
//   odoo-old/addons/website_slides_survey/models/slide_channel.py:22-36
// Odoo test: odoo-old/addons/website_slides_survey/tests/test_course_certification_failure.py
// The searches, the mail and the archive stay in the caller.

function input(values: Partial<FailedAttemptInput> & { id: bigint }): FailedAttemptInput {
  return {
    state: 'done',
    scoringSuccess: false,
    slidePartnerId: 50n,
    partnerId: 10n,
    channelId: 1n,
    surveyAccessMode: 'public',
    surveyUsersLoginRequired: true,
    surveyIsAttemptsLimited: true,
    surveyAttemptsLeft: 0,
    ...values,
  };
}

describe('planFailedAttempts (_check_for_failed_attempt, :27-63)', () => {
  test('only done, failed answers with a slide partner are considered', () => {
    const plan = planFailedAttempts([
      input({ id: 1n, state: 'new' }),
      input({ id: 2n, scoringSuccess: true }),
      input({ id: 3n, slidePartnerId: null }),
      input({ id: 4n }),
    ]);
    expect(plan.mailUserInputIds).toEqual([4n]);
  });

  test('an answer with attempts left is skipped', () => {
    const plan = planFailedAttempts([input({ id: 1n, surveyAttemptsLeft: 1 })]);
    expect(plan.mailUserInputIds).toEqual([]);
    expect(plan.membershipsToRemove).toEqual([]);
  });

  test('a public survey without login and without limit always has attempts left', () => {
    const plan = planFailedAttempts([
      input({
        id: 1n,
        surveyAccessMode: 'public',
        surveyUsersLoginRequired: false,
        surveyIsAttemptsLimited: false,
        surveyAttemptsLeft: 0,
      }),
    ]);
    expect(plan.mailUserInputIds).toEqual([]);
  });

  test('a failed answer without attempts left mails and removes the membership', () => {
    const plan = planFailedAttempts([input({ id: 1n })]);
    expect(plan.mailUserInputIds).toEqual([1n]);
    expect(plan.membershipsToRemove).toEqual([{ partnerId: 10n, channelIds: [1n] }]);
  });

  test('Odoo resets the membership map per answer: only the last one survives', () => {
    // survey_user.py:46 resets removed_memberships_per_partner inside the loop.
    const plan = planFailedAttempts([
      input({ id: 1n, partnerId: 10n, channelId: 1n }),
      input({ id: 2n, partnerId: 11n, channelId: 2n }),
    ]);
    expect(plan.mailUserInputIds).toEqual([1n, 2n]);
    expect(plan.membershipsToRemove).toEqual([{ partnerId: 11n, channelIds: [2n] }]);
  });

  test('a skipped last answer empties the map, even after an earlier failure', () => {
    const plan = planFailedAttempts([input({ id: 1n }), input({ id: 2n, surveyAttemptsLeft: 2 })]);
    expect(plan.mailUserInputIds).toEqual([1n]);
    expect(plan.membershipsToRemove).toEqual([]);
  });
});

describe('planSlidePartnerDetach (_remove_membership, slide_channel.py:22-36)', () => {
  const partners = [
    {
      id: 50n,
      partnerId: 10n,
      channelId: 1n,
      userInputIds: [501n, 502n],
    },
    {
      id: 51n,
      partnerId: 10n,
      channelId: 2n,
      userInputIds: [503n, 501n],
    },
    {
      id: 52n,
      partnerId: 11n,
      channelId: 1n,
      userInputIds: [504n],
    },
  ];

  test('the (partner, channel) pairs select the memberships to detach', () => {
    expect(
      planSlidePartnerDetach({
        channelIds: [1n],
        partnerIds: [10n],
        slidePartners: partners,
      }),
    ).toEqual({ slidePartnerIds: [50n], userInputIds: [501n, 502n] });
  });

  test('the user inputs of all selected memberships are deduplicated', () => {
    expect(
      planSlidePartnerDetach({
        channelIds: [1n, 2n],
        partnerIds: [10n],
        slidePartners: partners,
      }),
    ).toEqual({ slidePartnerIds: [50n, 51n], userInputIds: [501n, 502n, 503n] });
  });

  test('an empty channel or partner list matches nothing', () => {
    expect(
      planSlidePartnerDetach({ channelIds: [], partnerIds: [10n], slidePartners: partners }),
    ).toEqual({ slidePartnerIds: [], userInputIds: [] });
    expect(
      planSlidePartnerDetach({ channelIds: [1n], partnerIds: [], slidePartners: partners }),
    ).toEqual({ slidePartnerIds: [], userInputIds: [] });
  });
});
