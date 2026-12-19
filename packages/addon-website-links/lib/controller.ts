// Pure ports of the WebsiteUrl controller of the Odoo 20 website_links
// addon. Source: odoo-old/addons/website_links/controller/main.py:8-46.
// The HTTP routes, ORM searches and writes, access checks and template
// rendering stay with the caller.

export type ShortenUrlDecision =
  | { readonly kind: 'error'; readonly error: 'empty_url' }
  | { readonly kind: 'search-or-create'; readonly values: Readonly<Record<string, unknown>> };

/**
 * `create_shorten_url` validation (controller/main.py:10-13): a missing `url`
 * key or an empty string answers `{'error': 'empty_url'}`; every other value
 * (including `None`) is passed to
 * `link.tracker.search_or_create([post]).read()`, which is the caller's.
 */
export function decideShortenUrl(post: Readonly<Record<string, unknown>>): ShortenUrlDecision {
  if (!('url' in post) || post.url === '') {
    return { kind: 'error', error: 'empty_url' };
  }
  return { kind: 'search-or-create', values: post };
}

export interface ShortenUrlPageInput {
  readonly canCreateLinkTracker: boolean;
  readonly canCreateLinkTrackerCode: boolean;
  /** The query parameters of the `/r` request. */
  readonly params: Readonly<Record<string, unknown>>;
}

/**
 * `shorten_url` template values (controller/main.py:16-21): the two access
 * flags, then `**post`, so a query parameter wins on a key collision. The
 * access checks and the render are the caller's.
 */
export function shortenUrlPageValues(
  input: ShortenUrlPageInput,
): Readonly<Record<string, unknown>> {
  return {
    can_create_link_tracker: input.canCreateLinkTracker,
    can_create_link_tracker_code: input.canCreateLinkTrackerCode,
    ...input.params,
  };
}

export interface AddCodeInput {
  readonly newCode: string;
  /** `link_id` of the first code equal to `init_code`, or false when none. */
  readonly linkId: number | false;
  /** The codes already attached to that link. */
  readonly linkCodes: readonly string[];
}

export type AddCodePlan =
  | { readonly kind: 'existing'; readonly code: string }
  | {
      readonly kind: 'create';
      readonly values: { readonly code: string; readonly link_id: number | false };
    };

/**
 * `add_code` decision (controller/main.py:24-30): the `init_code` lookup gives
 * a `link_id`, then a code already used on that link is returned instead of
 * created. The source returns `new_code.read()` where `new_code` is a count,
 * so that branch would fail at runtime; the port returns the existing code for
 * the caller to read. The searches, the create and the read are the caller's.
 */
export function planAddCode(input: AddCodeInput): AddCodePlan {
  if (input.linkCodes.includes(input.newCode)) {
    return { kind: 'existing', code: input.newCode };
  }
  return { kind: 'create', values: { code: input.newCode, link_id: input.linkId } };
}

export interface StatisticsPageInput {
  /** Whether `link.tracker.code` found a row for the route code. */
  readonly codeFound: boolean;
  readonly canCreateLinkTrackerCode: boolean;
  /** `code.link_id.read()[0]`. */
  readonly linkValues: Readonly<Record<string, unknown>>;
}

export type StatisticsPageDecision =
  | {
      readonly kind: 'render';
      readonly template: 'website_links.graphs';
      readonly values: Readonly<Record<string, unknown>>;
    }
  | { readonly kind: 'redirect'; readonly location: '/'; readonly status: 301 };

/**
 * `statistics_shorten_url` decision (controller/main.py:37-46): a found code
 * renders `website_links.graphs` with the code-creation flag followed by the
 * link values (`**code.link_id.read()[0]` wins on collision); no code
 * redirects to `/` with status 301. The search, the read, the access check
 * and the render/redirect are the caller's.
 */
export function decideStatisticsPage(input: StatisticsPageInput): StatisticsPageDecision {
  if (!input.codeFound) {
    return { kind: 'redirect', location: '/', status: 301 };
  }
  return {
    kind: 'render',
    template: 'website_links.graphs',
    values: {
      can_create_link_tracker_code: input.canCreateLinkTrackerCode,
      ...input.linkValues,
    },
  };
}
