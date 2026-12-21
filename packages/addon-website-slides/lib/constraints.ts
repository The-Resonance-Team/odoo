// Pure ports of the Odoo 20 website_slides SQL CHECK constraints that span
// one row. Sources: odoo-old/addons/website_slides/models/slide_channel.py,
// slide_slide.py, slide_slide_partner.py and slide_channel_partner.py.
// PostgreSQL accepts a CHECK that is TRUE or NULL, so NULL operands never
// violate a rule; only a definite FALSE does (as in addon-slides).

/** An Odoo constraint, named `<model>.<constraint attribute>`. */
export type WebsiteSlidesConstraint =
  | 'slide.channel._check_enroll'
  | 'slide.slide._exclusion_html_content_and_url'
  | 'slide.slide.partner._check_vote'
  | 'slide.channel.partner._check_completion';

/** A violated constraint with the message Odoo raises. */
export interface WebsiteSlidesConstraintError {
  readonly constraint: WebsiteSlidesConstraint;
  readonly message: string;
}

/**
 * `slide.channel._check_enroll` (slide_channel.py:208-211):
 * `CHECK(visibility != 'members' OR enroll = 'invite')`. A NULL visibility or
 * enroll makes the expression NULL and passes.
 */
export function checkChannelEnroll(values: {
  readonly visibility?: string | null;
  readonly enroll?: string | null;
}): WebsiteSlidesConstraintError | null {
  if (values.visibility !== 'members' || values.enroll == null || values.enroll === 'invite') {
    return null;
  }
  return {
    constraint: 'slide.channel._check_enroll',
    message:
      "The Enroll Policy should be set to 'On Invitation' when visibility is set to 'Course Attendees'",
  };
}

/**
 * `slide.slide._exclusion_html_content_and_url` (slide_slide.py:174-177):
 * `CHECK(html_content IS NULL OR url IS NULL)`.
 */
export function checkSlideContentExclusion(values: {
  readonly htmlContent?: string | null;
  readonly url?: string | null;
}): WebsiteSlidesConstraintError | null {
  if (values.htmlContent == null || values.url == null) return null;
  return {
    constraint: 'slide.slide._exclusion_html_content_and_url',
    message: 'A slide is either filled with a url or HTML content. Not both.',
  };
}

/**
 * `slide.slide.partner._check_vote` (slide_slide_partner.py:24-27):
 * `CHECK(vote IN (-1, 0, 1))`. A NULL vote passes.
 */
export function checkSlidePartnerVote(vote?: number | null): WebsiteSlidesConstraintError | null {
  if (vote == null || vote === -1 || vote === 0 || vote === 1) return null;
  return {
    constraint: 'slide.slide.partner._check_vote',
    message: 'The vote must be 1, 0 or -1.',
  };
}

/**
 * `slide.channel.partner._check_completion` (slide_channel_partner.py:41-44):
 * `check(completion >= 0 and completion <= 100)`. A NULL completion passes.
 */
export function checkChannelPartnerCompletion(
  completion?: number | null,
): WebsiteSlidesConstraintError | null {
  if (completion == null || (completion >= 0 && completion <= 100)) return null;
  return {
    constraint: 'slide.channel.partner._check_completion',
    message: 'The completion of a channel is a percentage and should be between 0% and 100%.',
  };
}
