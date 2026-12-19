// Pure plan of slide.slide._generate_certification_url.
// Source: odoo-old/addons/website_slides_survey/models/slide_slide.py:132-171
// Odoo test: odoo-old/addons/website_slides_survey/tests/test_course_certification_failure.py
// The creates, the token generation and the URL of a created answer stay in
// the caller.

export interface CertificationAttempt {
  readonly id: bigint;
  /** `survey.user_input.create_date`, a datetime. */
  readonly createDate: Date;
  /** `survey.user_input.get_start_url()`. */
  readonly startUrl: string;
}

export interface CertificationMembership {
  readonly id: bigint;
  /** `slide.slide.partner.user_input_ids`, in recordset order. */
  readonly userInputs: readonly CertificationAttempt[];
}

export interface CertificationUrlSlide {
  readonly id: bigint;
  readonly slideCategory: string;
  readonly surveyId: bigint | null;
  readonly isMember: boolean;
  /** `slide.user_membership_id`; null is the empty recordset. */
  readonly membership: CertificationMembership | null;
}

/**
 * The values the addon passes to `survey.survey._create_answer`
 * (survey_survey.py:542-602). The base answer values (state, email, nickname,
 * the access token) are the caller's.
 */
export interface CertificationAnswerRequest {
  readonly slideId: bigint;
  readonly surveyId: bigint;
  readonly partnerId: bigint;
  readonly checkAttempts: false;
  readonly slidePartnerId: bigint | null;
  readonly testEntry: boolean;
  /** A fresh token for a member's new pool of attempts; none for a test entry. */
  readonly inviteToken: string | null;
}

export interface CertificationUrlPlan {
  /** Slide id to the start URL of its latest existing attempt. */
  readonly urls: ReadonlyMap<bigint, string>;
  /** Answers to create; their start URL comes from the created record. */
  readonly creates: readonly CertificationAnswerRequest[];
}

/**
 * `sorted(key=create_date, reverse=True)` then `next` (:147-149): the newest
 * attempt, the first in input order on equal dates. The One2many is ordered
 * `create_date desc` (survey_user_input.py:22), so that is Odoo's order.
 */
function latestAttempt(attempts: readonly CertificationAttempt[]): CertificationAttempt | null {
  let latest: CertificationAttempt | null = null;
  for (const attempt of attempts) {
    if (latest === null || attempt.createDate.getTime() > latest.createDate.getTime()) {
      latest = attempt;
    }
  }
  return latest;
}

/**
 * `_generate_certification_url` (slide_slide.py:132-171): only a certification
 * slide with a survey is handled. A member reuses the latest attempt of their
 * membership, or gets a new answer carrying the membership and a fresh invite
 * token; a non-member gets a test answer carrying only the slide. The map keeps
 * the slide order and the create list the order the slides are visited.
 */
export function planCertificationUrls(values: {
  readonly slides: readonly CertificationUrlSlide[];
  /** `env.user.partner_id`. */
  readonly partnerId: bigint;
  /** `survey.user_input._generate_invite_token()`, once per member create. */
  readonly generateInviteToken: () => string;
}): CertificationUrlPlan {
  const urls = new Map<bigint, string>();
  const creates: CertificationAnswerRequest[] = [];

  for (const slide of values.slides) {
    if (slide.slideCategory !== 'certification' || slide.surveyId === null) {
      continue;
    }
    if (slide.isMember) {
      const latest = latestAttempt(slide.membership?.userInputs ?? []);
      if (latest !== null) {
        urls.set(slide.id, latest.startUrl);
        continue;
      }
      creates.push({
        slideId: slide.id,
        surveyId: slide.surveyId,
        partnerId: values.partnerId,
        checkAttempts: false,
        slidePartnerId: slide.membership?.id ?? null,
        testEntry: false,
        inviteToken: values.generateInviteToken(),
      });
    } else {
      creates.push({
        slideId: slide.id,
        surveyId: slide.surveyId,
        partnerId: values.partnerId,
        checkAttempts: false,
        slidePartnerId: null,
        testEntry: true,
        inviteToken: null,
      });
    }
  }

  return { urls, creates };
}
