import { describe, expect, test } from 'bun:test';

import {
  computeMembersCertifiedCount,
  computeSurveyScoringSuccess,
  planCertifiedChannelPartners,
  selectSlidesToMarkCompleted,
} from '../index';

// Odoo 20 sources:
//   odoo-old/addons/website_slides_survey/models/slide_slide.py:13-42
//   odoo-old/addons/website_slides_survey/models/slide_channel.py:38-48
// Odoo test: odoo-old/addons/website_slides_survey/tests/test_course_certification_stats.py

describe('computeSurveyScoringSuccess (_compute_survey_scoring_success, :13-21)', () => {
  test('one succeeded answer is enough, unrelated memberships are ignored', () => {
    expect(
      computeSurveyScoringSuccess({
        slidePartnerIds: [50n, 51n, 52n],
        userInputs: [
          { slidePartnerId: 51n, scoringSuccess: true },
          { slidePartnerId: 50n, scoringSuccess: false },
          { slidePartnerId: 99n, scoringSuccess: true },
        ],
      }),
    ).toEqual([
      { slidePartnerId: 50n, surveyScoringSuccess: false },
      { slidePartnerId: 51n, surveyScoringSuccess: true },
      { slidePartnerId: 52n, surveyScoringSuccess: false },
    ]);
  });

  test('no answer means no success', () => {
    expect(computeSurveyScoringSuccess({ slidePartnerIds: [50n], userInputs: [] })).toEqual([
      { slidePartnerId: 50n, surveyScoringSuccess: false },
    ]);
  });
});

describe('selectSlidesToMarkCompleted (_compute_field_value, :23-28)', () => {
  test('the succeeded memberships are written completed', () => {
    expect(
      selectSlidesToMarkCompleted([
        { slidePartnerId: 50n, surveyScoringSuccess: false },
        { slidePartnerId: 51n, surveyScoringSuccess: true },
      ]),
    ).toEqual([51n]);
  });
});

describe('planCertifiedChannelPartners (_recompute_completion, :30-42)', () => {
  test('a not-certified membership of a succeeded (partner, channel) is certified', () => {
    expect(
      planCertifiedChannelPartners({
        certifiedSlidePartners: [{ partnerId: 10n, channelId: 1n, surveyScoringSuccess: true }],
        channelPartners: [
          { id: 100n, partnerId: 10n, channelId: 1n, surveyCertificationSuccess: false },
          { id: 101n, partnerId: 11n, channelId: 1n, surveyCertificationSuccess: false },
          { id: 102n, partnerId: 10n, channelId: 2n, surveyCertificationSuccess: false },
        ],
      }),
    ).toEqual([100n]);
  });

  test('an already certified membership is not selected again', () => {
    expect(
      planCertifiedChannelPartners({
        certifiedSlidePartners: [{ partnerId: 10n, channelId: 1n, surveyScoringSuccess: true }],
        channelPartners: [
          { id: 100n, partnerId: 10n, channelId: 1n, surveyCertificationSuccess: true },
        ],
      }),
    ).toEqual([]);
  });

  test('a failed slide membership certifies nothing', () => {
    expect(
      planCertifiedChannelPartners({
        certifiedSlidePartners: [{ partnerId: 10n, channelId: 1n, surveyScoringSuccess: false }],
        channelPartners: [
          { id: 100n, partnerId: 10n, channelId: 1n, surveyCertificationSuccess: false },
        ],
      }),
    ).toEqual([]);
  });
});

describe('computeMembersCertifiedCount (_compute_members_certified_count, slide_channel.py:38-48)', () => {
  test('counts the certified memberships per channel, with a zero default', () => {
    expect(
      computeMembersCertifiedCount({
        channelIds: [1n, 2n, 3n],
        memberships: [
          { channelId: 1n, surveyCertificationSuccess: true },
          { channelId: 1n, surveyCertificationSuccess: true },
          { channelId: 2n, surveyCertificationSuccess: false },
          { channelId: 3n, surveyCertificationSuccess: true },
        ],
      }),
    ).toEqual([
      { channelId: 1n, count: 2 },
      { channelId: 2n, count: 0 },
      { channelId: 3n, count: 1 },
    ]);
  });
});
