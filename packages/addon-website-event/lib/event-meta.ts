// Pure port of the event website meta values.
// Source: odoo-old/addons/website_event/models/event_event.py (pinned
// 67611077d3ee)
//   _default_website_meta :530-539
//   _default_cover_properties :36-44
// The parent _default_website_meta values are inputs.

/** `_default_cover_properties` (:36-44): the event cover defaults. */
export const DEFAULT_EVENT_COVER_PROPERTIES: Readonly<Record<string, string>> = {
  'background-image': "url('/website_event/static/src/img/event_cover_4.jpg')",
  opacity: '0.4',
  resize_class: 'cover_auto',
};

/** `_default_cover_properties` (:36-44): the parent defaults overridden by the event ones. */
export function defaultCoverProperties(
  baseProperties: Readonly<Record<string, string>>,
): Record<string, string> {
  return { ...baseProperties, ...DEFAULT_EVENT_COVER_PROPERTIES };
}

export interface WebsiteMeta {
  readonly defaultOpengraph: Readonly<Record<string, string | null>>;
  readonly defaultTwitter: Readonly<Record<string, string | null>>;
  readonly defaultMetaDescription: string | null;
}

export interface WebsiteMetaInput {
  /** `cover_properties` JSON. */
  readonly coverProperties: string;
  readonly name: string;
  readonly subtitle: string | null;
  readonly base?: Partial<WebsiteMeta>;
}

/**
 * The cover background image of `_default_website_meta` (:530-539): the
 * 'background-image' value without its 'url(' wrapper and quotes, '' when
 * absent (the 'none' default sliced like Odoo's [4:-1]).
 */
export function coverImageFromProperties(coverProperties: string): string {
  const properties = JSON.parse(coverProperties) as Record<string, string>;
  const background = properties['background-image'] ?? 'none';
  return background.slice(4, -1).replace(/^["']+|["']+$/g, '');
}

/**
 * `_get_image_url` of the cover properties mixin (website/mixins.py:199-205):
 * the URL inside the background image `url(...)`, null when there is none.
 */
export function imageUrlFromCoverProperties(coverProperties: string): string | null {
  const properties = JSON.parse(coverProperties) as Record<string, string>;
  const background = properties['background-image'] ?? 'none';
  const match = /url\(\s*(['"]?)(.*?)\1\s*\)/.exec(background);
  return match ? (match[2] ?? null) : null;
}

/**
 * `_default_website_meta` (:530-539): the cover image, event name and
 * subtitle fill the OpenGraph values, the Twitter card is a summary and the
 * subtitle is the meta description.
 */
export function defaultWebsiteMeta(input: WebsiteMetaInput): WebsiteMeta {
  const base = input.base ?? {};
  return {
    defaultOpengraph: {
      ...base.defaultOpengraph,
      'og:image': coverImageFromProperties(input.coverProperties),
      'og:title': input.name,
      'og:description': input.subtitle,
    },
    defaultTwitter: {
      ...base.defaultTwitter,
      'twitter:card': 'summary',
    },
    defaultMetaDescription: input.subtitle,
  };
}
