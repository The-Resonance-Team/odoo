// URL helpers of the Odoo 20 `website` addon, ported as pure functions.
// Odoo references are to the pinned checkout: addons/website/models/website.py,
// addons/website/tools.py and odoo/tools/urls.py.

export interface ParsedUrl {
  scheme: string;
  netloc: string;
  path: string;
  query: string;
  fragment: string;
}

const URL_PATTERN =
  /^(?:([A-Za-z][A-Za-z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#([\s\S]*))?$/;

/**
 * Split a URL into its RFC 3986 parts, mirroring werkzeug.urls.url_parse as
 * used by website_menu.py:56 and tools.py:174-191.
 */
export function parseUrl(url: string): ParsedUrl {
  const match = URL_PATTERN.exec(url ?? '');
  return {
    scheme: match?.[1] ?? '',
    netloc: match?.[2] ?? '',
    path: match?.[3] ?? '',
    query: match?.[4] ?? '',
    fragment: match?.[5] ?? '',
  };
}

/** Rebuild a URL from its parts, like urllib.parse.urlunsplit. */
export function urlUnsplit(parts: ParsedUrl): string {
  return (
    (parts.scheme ? `${parts.scheme}:` : '') +
    (parts.netloc ? `//${parts.netloc}` : '') +
    parts.path +
    (parts.query ? `?${parts.query}` : '') +
    (parts.fragment ? `#${parts.fragment}` : '')
  );
}

/**
 * Decode a query string into ordered (key, value) pairs, duplicates kept, like
 * werkzeug.urls.url_decode(...).items(multi=True) in website_menu.py:333-340.
 */
export function decodeQuery(query: string): Array<[string, string]> {
  return [...new URLSearchParams(query).entries()];
}

/** Whether \`path\` is \`basePath\` or lives below it (odoo/tools/urls.py:14-18). */
export function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return !remainder || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * Detect '.' or '..' path segments after percent-decoding, like
 * odoo.tools.urls._contains_dot_segments (odoo/tools/urls.py:7-11), used by the
 * website domain constraint at website.py:446-458.
 */
export function containsDotSegments(path: string): boolean {
  const decoded = decodeURIComponent(path);
  return decoded.split('/').some((segment) => segment === '.' || segment === '..');
}

/**
 * Join a trusted base URL with a relative URL, ported from
 * odoo.tools.urls.urljoin (odoo/tools/urls.py:20-80) as used by get_cdn_url
 * (website.py:2003-2013) and the SEO metadata (mixins.py:50-95).
 */
export function urlJoin(base: string, extra: string): string {
  const b = parseUrl(base);
  const e = parseUrl(extra);
  let extraPath = e.path;

  if (e.scheme || e.netloc) {
    if (e.scheme !== b.scheme || e.netloc !== b.netloc || !isWithinPath(extraPath, b.path)) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraPath.slice(b.path.length);
  }

  let path = b.path;
  if (extraPath) {
    let start = 0;
    while (
      start < extraPath.length &&
      (extraPath[start] === '/' || extraPath[start] === '\\' || extraPath.charCodeAt(start) <= 0x20)
    ) {
      start += 1;
    }
    extraPath = extraPath.slice(start);
    path = `${path}/${extraPath}`;
  }
  path = path.replace(/\/{2,}/g, '/');

  if (containsDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }

  return urlUnsplit({
    scheme: b.scheme,
    netloc: b.netloc,
    path,
    query: e.query,
    fragment: e.fragment,
  });
}

/**
 * Prefix a scheme-less website domain with https:// and strip trailing
 * slashes (website.py:427-438).
 */
export function normalizeDomainUrl(url: string): string {
  let normalized = url;
  if (!normalized.startsWith('http')) {
    normalized = `https://${normalized}`;
  }
  return normalized.replace(/\/+$/, '');
}

/** Strip the trailing slashes of a homepage URL (website.py:440-444). */
export function normalizeHomepageUrl(homepageUrl: string): string {
  return homepageUrl.replace(/\/+$/, '');
}

/**
 * The homepage URL constraint (website.py:460-464): a truthy homepage URL must
 * be relative and start with '/'. Returns an error code or null when valid.
 */
export function validateHomepageUrl(homepageUrl: string | false | null | undefined): string | null {
  if (homepageUrl && !homepageUrl.startsWith('/')) {
    return 'homepage-url-must-be-relative';
  }
  return null;
}

/**
 * NFKD-normalize an URL and strip combining marks before comparing it, so that
 * accents like 'è' become 'e' (website.py:1457-1460, inner _normalize_url).
 */
export function normalizeUrlForUniquePath(url: string): string {
  return Array.from(url.normalize('NFKD'))
    .filter((char) => !/\p{Mn}/u.test(char))
    .join('');
}

/**
 * Suffix an URL with a counter until it is unique among the website's pages
 * (website.py:1452-1476 `get_unique_path`).
 */
export function getUniquePath(pageUrl: string, existingUrls: Iterable<string>): string {
  const normalized = normalizeUrlForUniquePath(pageUrl);
  const existing = new Set(
    [...existingUrls].map((url) => (url ? normalizeUrlForUniquePath(url) : '')),
  );
  let counter = 0;
  let candidate = normalized;
  while (existing.has(candidate)) {
    counter += 1;
    candidate = `${normalized}-${counter}`;
  }
  return pageUrl + (counter ? `-${counter}` : '');
}

/**
 * Netloc of an URL without scheme, with an optional www. strip, like
 * tools.py:174-191 `get_base_domain`.
 */
export function getBaseDomain(url: string, stripWww = false): string {
  if (!url) {
    return '';
  }
  let netloc = parseUrl(url).netloc;
  if (stripWww && netloc.startsWith('www.')) {
    netloc = netloc.slice(4);
  }
  return netloc;
}

/**
 * ASCII (IDNA) form of an URL's domain, lowercased and without www., as used by
 * website.py:541-542 `_idna_url`.
 */
export function idnaUrl(url: string): string {
  const domain = getBaseDomain(url.toLowerCase(), true);
  if (!domain) {
    return '';
  }
  try {
    return new URL(`http://${domain}`).host;
  } catch {
    return domain;
  }
}

/**
 * Whether an URL belongs to the website's own domain and must therefore be
 * indexed, ignoring the www., http(s) and case differences
 * (website.py:544-560 `_is_indexable_url`).
 */
export function isIndexableUrl(url: string, websiteDomain: string): boolean {
  return idnaUrl(url) === idnaUrl(websiteDomain);
}

/**
 * The path whose canonical URL is requested: the homepage's canonical URL is
 * always '/' (website.py:2044-2053).
 */
export function canonicalPath(
  path: string,
  homepageUrl: string | false | null | undefined,
): string {
  return path === homepageUrl ? '/' : path;
}

/**
 * Whether the current request URL already is canonical; Odoo compares the raw
 * request URL with the quoted canonical one, so a path with quotable
 * characters is never canonical (website.py:2055-2067).
 */
export function isCanonicalUrl(currentUrl: string, canonicalUrl: string): boolean {
  return currentUrl === canonicalUrl;
}
