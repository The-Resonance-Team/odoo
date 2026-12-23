// Pure ports of mail.render.mixin._shorten_links_text
// (addons/link_tracker/models/mail_render_mixin.py:76-102) and the
// odoo/tools/mail.py helpers it calls: TEXT_URL_ALLOWED_GROUP and
// TEXT_URL_REGEX (:515-519), text_url_replace (:1036-1038).
// The tracker search_or_create and the base URL config parameter are the
// caller's.

import { splitUrl } from './url';

/** `TEXT_URL_ALLOWED_GROUP`: characters that may continue a URL. */
export const TEXT_URL_ALLOWED_GROUP = String.raw`(?:[\p{L}\p{N}_@:%+&~#=/-]|[.,][^\s](?!$))`;

/** `TEXT_URL_REGEX` (odoo/tools/mail.py:516-519), Unicode-aware like Python's \w. */
export const TEXT_URL_REGEX_SOURCE = String.raw`https?://${TEXT_URL_ALLOWED_GROUP}+(?:\?(?:[^\s.,]|[.,][^\s](?!$))+)?`;

/**
 * `set(re.findall(TEXT_URL_REGEX, content))` (mail_render_mixin.py:87):
 * distinct URLs. Python's set order is arbitrary; this keeps first appearance.
 */
export function findTextUrls(content: string): string[] {
  return [...new Set(content.match(new RegExp(TEXT_URL_REGEX_SOURCE, 'gu')) ?? [])];
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};

/**
 * `html.unescape` for numeric references and the common named entities. The
 * full HTML5 named-entity table is not embedded; a caller that needs it can
 * pass its own decoder to `planShortenLinksText`.
 */
export function htmlUnescape(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);/g, (match, entity: string) => {
    if (entity.startsWith('#')) {
      const hex = entity[1] === 'x' || entity[1] === 'X';
      const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match;
    }
    return NAMED_ENTITIES[entity] ?? match;
  });
}

export interface TextUrlFilterOptions {
  readonly baseUrl: string;
  /** URL regexes whose match in the path skips shortening. */
  readonly blacklist?: readonly string[];
}

/**
 * mail_render_mixin.py:88-94: skip already-shortened links, the SMS
 * unsubscribe schema, and blacklisted paths matched with a `([#?/]|$)`
 * boundary.
 */
export function shouldShortenTextUrl(url: string, options: TextUrlFilterOptions): boolean {
  if (url.startsWith(`${options.baseUrl}/r/`) || url.startsWith(`${options.baseUrl}/sms/`)) {
    return false;
  }
  const path = splitUrl(url).path;
  return !(options.blacklist ?? []).some((item) => new RegExp(`${item}([#?/]|$)`).test(path));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * `text_url_replace` (odoo/tools/mail.py:1036-1038): replace a URL without
 * matching it as a subpart of a longer URL.
 */
export function textUrlReplace(originalUrl: string, newUrl: string, text: string): string {
  const pattern = new RegExp(`${escapeRegExp(originalUrl)}(?!${TEXT_URL_ALLOWED_GROUP})`, 'gu');
  return text.replace(pattern, () => newUrl);
}

export interface ShortenLinksTextOptions extends TextUrlFilterOptions {
  /** Values merged into each link.tracker create values. */
  readonly linkTrackerVals?: Readonly<Record<string, unknown>>;
  /** link.tracker search_or_create for one values dict; its short URL or null. */
  readonly shorten: (createVals: Readonly<Record<string, unknown>>) => string | null;
  /** html.unescape; defaults to the local decoder. */
  readonly unescape?: (url: string) => string;
}

/**
 * `_shorten_links_text` (mail_render_mixin.py:76-102): for each distinct URL,
 * skip the filtered ones, create a tracker and replace the URL with its short
 * URL when it has one.
 */
export function planShortenLinksText(content: string, options: ShortenLinksTextOptions): string {
  if (!content) return content;
  const unescape = options.unescape ?? htmlUnescape;
  let result = content;
  for (const originalUrl of findTextUrls(content)) {
    if (!shouldShortenTextUrl(originalUrl, options)) continue;
    const createVals = { ...options.linkTrackerVals, url: unescape(originalUrl) };
    const short = options.shorten(createVals);
    if (short) result = textUrlReplace(originalUrl, short, result);
  }
  return result;
}
