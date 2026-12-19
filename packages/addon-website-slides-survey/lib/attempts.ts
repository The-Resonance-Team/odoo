// Pure parts of the failed-certification membership flow.
// Sources:
//   odoo-old/addons/website_slides_survey/models/survey_user.py
//     _check_for_failed_attempt :27-63
//   odoo-old/addons/website_slides_survey/models/slide_channel.py
//     _remove_membership       :22-36
//   odoo-old/addons/website_slides/models/slide_channel.py
//     _remove_membership       :843-860
//   odoo-old/addons/survey/models/survey_survey.py
//     _has_attempts_left       :674-680
// Odoo test: odoo-old/addons/website_slides_survey/tests/test_course_certification_failure.py
// The searches, the mail send, the writes and the archive stay in the caller.

import { hasAttemptsLeft } from '@odoo/addon-survey';

export interface FailedAttemptInput {
  readonly id: bigint;
  readonly state: string;
  readonly scoringSuccess: boolean;
  readonly slidePartnerId: bigint | null;
  /** `slide_partner_id.partner_id`. */
  readonly partnerId: bigint | null;
  /** `slide_partner_id.channel_id`. */
  readonly channelId: bigint | null;
  readonly surveyAccessMode: string;
  readonly surveyUsersLoginRequired: boolean;
  readonly surveyIsAttemptsLimited: boolean;
  /** `_get_number_of_attempts_lefts(partner, email, invite_token)`. */
  readonly surveyAttemptsLeft: number;
}

export interface FailedAttemptMembership {
  /** The dict key `user_input.partner_id`; null is the empty recordset. */
  readonly partnerId: bigint | null;
  /** The channel recordset union, first occurrence order. */
  readonly channelIds: readonly bigint[];
}

export interface FailedAttemptPlan {
  /** Answers whose failure mail is sent, in answer order. */
  readonly mailUserInputIds: readonly bigint[];
  /** The memberships `_remove_membership` runs on, after the loop. */
  readonly membershipsToRemove: readonly FailedAttemptMembership[];
}

/**
 * `_check_for_failed_attempt` (survey_user.py:27-63): only a done, failed
 * answer with a slide partner is considered, and an answer whose survey still
 * has attempts left is skipped (`_has_attempts_left`, addon-survey).
 *
 * Odoo resets `removed_memberships_per_partner` inside the loop (:46), so only
 * the last processed answer's partner and channel survive to the removal loop
 * (:62-63). That quirk is preserved: the mail is sent for every failed answer
 * without attempts left, but at most one membership is removed.
 */
export function planFailedAttempts(inputs: readonly FailedAttemptInput[]): FailedAttemptPlan {
  const mailUserInputIds: bigint[] = [];
  let membershipsPerPartner = new Map<bigint | null, bigint[]>();

  for (const input of inputs) {
    membershipsPerPartner = new Map();
    if (input.state !== 'done' || input.scoringSuccess || input.slidePartnerId === null) {
      continue;
    }
    if (
      hasAttemptsLeft({
        accessMode: input.surveyAccessMode,
        usersLoginRequired: input.surveyUsersLoginRequired,
        isAttemptsLimited: input.surveyIsAttemptsLimited,
        attemptsLeft: input.surveyAttemptsLeft,
      })
    ) {
      continue;
    }
    mailUserInputIds.push(input.id);
    const channelIds = membershipsPerPartner.get(input.partnerId) ?? [];
    if (input.channelId !== null && !channelIds.includes(input.channelId)) {
      channelIds.push(input.channelId);
    }
    membershipsPerPartner.set(input.partnerId, channelIds);
  }

  return {
    mailUserInputIds,
    membershipsToRemove: [...membershipsPerPartner].map(([partnerId, channelIds]) => ({
      partnerId,
      channelIds,
    })),
  };
}

export interface SlidePartnerMembership {
  readonly id: bigint;
  readonly partnerId: bigint;
  readonly channelId: bigint;
  /** `survey.user_input` ids of this membership, in recordset order. */
  readonly userInputIds: readonly bigint[];
}

export interface SlidePartnerDetachPlan {
  readonly slidePartnerIds: readonly bigint[];
  readonly userInputIds: readonly bigint[];
}

/**
 * The addon's `_remove_membership` (slide_channel.py:22-36): the slide
 * memberships matching the removed (partner, channel) pairs are searched
 * (:29-34), then every user input of those memberships loses its
 * `slide_partner_id` (:35), so the next enrollment starts a new pool of
 * attempts. The base website_slides unsubscribe and archive (:843-860) are the
 * caller's. An empty channel or partner list makes Odoo's `Domain.OR` match
 * nothing.
 */
export function planSlidePartnerDetach(values: {
  readonly channelIds: readonly bigint[];
  readonly partnerIds: readonly bigint[];
  readonly slidePartners: readonly SlidePartnerMembership[];
}): SlidePartnerDetachPlan {
  if (values.channelIds.length === 0 || values.partnerIds.length === 0) {
    return { slidePartnerIds: [], userInputIds: [] };
  }
  const matched = values.slidePartners.filter(
    (slidePartner) =>
      values.partnerIds.includes(slidePartner.partnerId) &&
      values.channelIds.includes(slidePartner.channelId),
  );
  const userInputIds: bigint[] = [];
  for (const slidePartner of matched) {
    for (const userInputId of slidePartner.userInputIds) {
      if (!userInputIds.includes(userInputId)) {
        userInputIds.push(userInputId);
      }
    }
  }
  return {
    slidePartnerIds: matched.map((slidePartner) => slidePartner.id),
    userInputIds,
  };
}
