// Pure port of WebsiteProfile._prepare_url_from_info.
// Source: odoo-old/addons/website_profile/controllers/main.py:100-112
// (pinned 67611077d3ee). The Odoo test is
// tests/test_website_profile.py:15-41 (test_prepare_url_from_info).

export interface UrlFromInfoInput {
  /** The Referer header, verbatim. */
  readonly referer?: string | null;
  /** request.httprequest.url, usually absolute. */
  readonly currentUrl: string;
  /** Translation of 'Forum'; defaults to the English source string. */
  readonly forumLabel?: string;
  /** Translation of 'All Courses'; defaults to the English source string. */
  readonly slidesLabel?: string;
}

export interface UrlFromInfo {
  readonly urlFrom: string | null;
  readonly urlFromLabel: string | null;
}

const VOID_URL_FROM: UrlFromInfo = { urlFrom: null, urlFromLabel: null };

interface SplitUrl {
  readonly netloc: string;
  readonly path: string;
}

/**
 * The netloc and path parts of Python's urlsplit for the URLs this method
 * sees: an absolute Referer/current URL, or a relative Referer (empty netloc).
 * The netloc is kept verbatim, like Python's, rather than lowercased.
 */
function splitUrl(url: string): SplitUrl {
  let rest = url;
  const scheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.exec(url);
  const hasAuthority = Boolean(scheme) || url.startsWith('//');
  if (scheme) {
    rest = url.slice(scheme[0].length);
  } else if (rest.startsWith('//')) {
    rest = rest.slice(2);
  }
  let netloc = '';
  if (hasAuthority) {
    const authorityEnd = rest.search(/[/?#]/);
    netloc = authorityEnd === -1 ? rest : rest.slice(0, authorityEnd);
    rest = authorityEnd === -1 ? '' : rest.slice(authorityEnd);
  }
  const pathEnd = rest.search(/[?#]/);
  const path = pathEnd === -1 ? rest : rest.slice(0, pathEnd);
  return { netloc, path };
}

/**
 * _prepare_url_from_info (controllers/main.py:100-112): when the Referer is
 * on the same netloc as the current request and its path is /forum, /slides
 * or below one of them, return the Referer and the matching label; otherwise
 * both values are null. Odoo builds the label from a lazy translation; the
 * English source strings are the defaults here.
 */
export function prepareUrlFromInfo(input: UrlFromInfoInput): UrlFromInfo {
  const referer = input.referer;
  if (!referer) {
    return VOID_URL_FROM;
  }
  const from = splitUrl(referer);
  if (from.netloc !== splitUrl(input.currentUrl).netloc) {
    return VOID_URL_FROM;
  }
  const prefixes: readonly (readonly [prefix: string, label: string])[] = [
    ['forum', input.forumLabel ?? 'Forum'],
    ['slides', input.slidesLabel ?? 'All Courses'],
  ];
  for (const [prefix, label] of prefixes) {
    if (from.path === `/${prefix}` || from.path.startsWith(`/${prefix}/`)) {
      return { urlFrom: referer, urlFromLabel: label };
    }
  }
  return VOID_URL_FROM;
}
