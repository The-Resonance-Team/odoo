// Pure parts of the certification completion chain:
//   slide.slide.partner._compute_survey_scoring_success
//     odoo-old/addons/website_slides_survey/models/slide_slide.py:13-21
//   slide.slide.partner._compute_field_value
//     odoo-old/addons/website_slides_survey/models/slide_slide.py:23-28
//   slide.slide.partner._recompute_completion
//     odoo-old/addons/website_slides_survey/models/slide_slide.py:30-42
//   slide.channel._compute_members_certified_count
//     odoo-old/addons/website_slides_survey/models/slide_channel.py:38-48
// Odoo test: odoo-old/addons/website_slides_survey/tests/test_course_certification_stats.py
// The searches, the writes and the read_group stay in the caller.

export interface SlidePartnerSuccess {
  readonly slidePartnerId: bigint;
  readonly surveyScoringSuccess: boolean;
}

/**
 * `_compute_survey_scoring_success` (slide_slide.py:13-21): a slide membership
 * succeeded when one of its certification answers has `scoring_success`.
 * Answers of other memberships are ignored, and the result keeps the input
 * membership order.
 */
export function computeSurveyScoringSuccess(values: {
  readonly slidePartnerIds: readonly bigint[];
  readonly userInputs: readonly {
    readonly slidePartnerId: bigint | null;
    readonly scoringSuccess: boolean;
  }[];
}): readonly SlidePartnerSuccess[] {
  const succeeded = new Set<bigint>();
  for (const userInput of values.userInputs) {
    if (userInput.scoringSuccess && userInput.slidePartnerId !== null) {
      succeeded.add(userInput.slidePartnerId);
    }
  }
  return values.slidePartnerIds.map((slidePartnerId) => ({
    slidePartnerId,
    surveyScoringSuccess: succeeded.has(slidePartnerId),
  }));
}

/**
 * `_compute_field_value` (slide_slide.py:23-28): after the compute, every
 * membership whose certification succeeded is written `completed: True`.
 */
export function selectSlidesToMarkCompleted(
  successes: readonly SlidePartnerSuccess[],
): readonly bigint[] {
  return successes
    .filter((success) => success.surveyScoringSuccess)
    .map((success) => success.slidePartnerId);
}

export interface ChannelPartnerRef {
  readonly id: bigint;
  readonly partnerId: bigint;
  readonly channelId: bigint;
  readonly surveyCertificationSuccess: boolean;
}

/**
 * `_recompute_completion` (slide_slide.py:30-42): a channel membership is
 * certified when its (partner, channel) pair has a succeeded slide membership
 * and it is not certified yet. The Odoo search domain is
 * `survey_certification_success = False & OR(partner_id = ... & channel_id = ...)`;
 * the result keeps the channel membership order.
 */
export function planCertifiedChannelPartners(values: {
  readonly certifiedSlidePartners: readonly {
    readonly partnerId: bigint;
    readonly channelId: bigint;
    readonly surveyScoringSuccess: boolean;
  }[];
  readonly channelPartners: readonly ChannelPartnerRef[];
}): readonly bigint[] {
  const certifiedPairs = new Set<string>();
  for (const slidePartner of values.certifiedSlidePartners) {
    if (slidePartner.surveyScoringSuccess) {
      certifiedPairs.add(`${slidePartner.partnerId}:${slidePartner.channelId}`);
    }
  }
  if (certifiedPairs.size === 0) {
    return [];
  }
  return values.channelPartners
    .filter(
      (channelPartner) =>
        !channelPartner.surveyCertificationSuccess &&
        certifiedPairs.has(`${channelPartner.partnerId}:${channelPartner.channelId}`),
    )
    .map((channelPartner) => channelPartner.id);
}

/**
 * `_compute_members_certified_count` (slide_channel.py:38-48): the number of
 * certified members per channel, 0 when the read_group has no row. Every input
 * channel gets one entry, in input order.
 */
export function computeMembersCertifiedCount(values: {
  readonly channelIds: readonly bigint[];
  readonly memberships: readonly {
    readonly channelId: bigint;
    readonly surveyCertificationSuccess: boolean;
  }[];
}): readonly { readonly channelId: bigint; readonly count: number }[] {
  const counts = new Map<bigint, number>();
  for (const membership of values.memberships) {
    if (membership.surveyCertificationSuccess) {
      counts.set(membership.channelId, (counts.get(membership.channelId) ?? 0) + 1);
    }
  }
  return values.channelIds.map((channelId) => ({
    channelId,
    count: counts.get(channelId) ?? 0,
  }));
}
