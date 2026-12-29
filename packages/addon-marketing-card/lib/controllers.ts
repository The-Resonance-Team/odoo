// Pure ports of the marketing card HTTP controller decisions.
// Source: odoo-old/addons/marketing_card/controllers/marketing_card.py
// Routes, rendering, redirection and the click creation stay in the caller.

/** Known social network crawler user agents (marketing_card.py:7-20). */
export const SOCIAL_NETWORK_USER_AGENTS = Object.freeze([
  'Facebot',
  'facebookexternalhit',
  'Twitterbot',
  'LinkedInBot',
  'WhatsApp',
  'Pinterest',
  'Pinterestbot',
] as const);

/** `_is_crawler` (marketing_card.py:23-29): substring match on the user agent. */
export function isSocialCrawler(userAgent: string): boolean {
  return SOCIAL_NETWORK_USER_AGENTS.some((name) => userAgent.includes(name));
}

/**
 * Card image route share status (marketing_card.py:34-37): a crawler fetching
 * the image marks the card shared, anything else leaves it untouched.
 */
export function shareStatusOnCrawler(
  shareStatus: import('./card-card').CardShareStatus,
  isCrawler: boolean,
): import('./card-card').CardShareStatus {
  if (isCrawler && shareStatus !== 'shared') {
    return 'shared';
  }
  return shareStatus;
}

/**
 * Card preview route share status (marketing_card.py:48-54): a preview marks
 * an unset status visited, and a better existing status stays.
 */
export function shareStatusOnPreview(
  shareStatus: import('./card-card').CardShareStatus,
): import('./card-card').CardShareStatus {
  return shareStatus || 'visited';
}

export interface CardRedirectInput {
  readonly cardActive: boolean;
  readonly targetUrl: string | false;
  /** `record.exists()` for card.res_id. */
  readonly recordExists: boolean;
  /** `_get_record_url(record)`, '' when not published. */
  readonly recordUrl: string | false;
  readonly baseUrl: string;
  readonly linkTrackerShortUrl: string | false;
  readonly linkTrackerCode: string | false;
}

export interface CardRedirectPlan {
  readonly untrackedUrl: string;
  readonly redirectUrl: string;
  readonly trackClick: boolean;
  readonly recordUrl: string | false;
}

/**
 * `card_campaign_redirect` target selection (marketing_card.py:66-115): the
 * target URL first, then a published record URL, then the base URL. An active
 * card with a record URL redirects untracked and records the click itself; one
 * without uses the short tracker URL. An inactive (preview) card is untracked
 * and never counted.
 */
export function planCardRedirect(input: CardRedirectInput): CardRedirectPlan {
  let recordUrl: string | false = false;
  let untrackedUrl = input.targetUrl;
  if (!untrackedUrl && input.recordExists) {
    recordUrl = input.recordUrl;
    untrackedUrl = recordUrl;
  }
  if (!untrackedUrl) {
    untrackedUrl = input.baseUrl;
  }
  let redirectUrl: string;
  let trackClick = false;
  if (input.cardActive) {
    if (recordUrl) {
      redirectUrl = untrackedUrl;
      trackClick = Boolean(input.linkTrackerCode);
    } else {
      redirectUrl = input.linkTrackerShortUrl || untrackedUrl;
    }
  } else {
    redirectUrl = untrackedUrl;
  }
  return { untrackedUrl, redirectUrl, trackClick, recordUrl };
}

/**
 * Offsite LinkedIn share fallback (marketing_card_linkedin.py:37-41): the
 * share URL plus the optional post suggestion, in insertion order.
 */
export function buildLinkedinShareOffsiteUrl(
  redirectUrl: string,
  postSuggestion: string | false,
): string {
  const params = new URLSearchParams();
  params.set('shareActive', 'true');
  params.set('url', redirectUrl);
  if (postSuggestion) {
    params.set('text', postSuggestion);
  }
  return `https://www.linkedin.com/sharing/share-offsite/?${params.toString()}`;
}
