// `website.rewrite` decisions of the Odoo 20 `website` addon
// (addons/website/models/website_rewrite.py and addons/website/models/ir_http.py).

export type RewriteError =
  | 'url-to-empty'
  | 'url-must-not-start-hash'
  | 'url-to-same-as-from'
  | 'url-to-must-start-slash'
  | 'url-to-missing-param'
  | 'url-to-extra-param'
  | 'url-to-homepage'
  | 'url-to-existing-page'
  | 'url-to-invalid';

/**
 * The `url_to` constraint (website_rewrite.py:100-138 `_check_url_to`),
 * returning the first error Odoo would raise. Route parameters are the
 * `/<...>` markers; `routeIsValid` stands for the werkzeug rule compilation.
 */
export function validateRewrite(input: {
  urlFrom: string;
  urlTo: string | false | null;
  redirectType: string;
  existingRouteUrls: readonly string[];
  routeIsValid: boolean;
}): RewriteError | null {
  const urlTo = input.urlTo || '';
  if (['301', '302', '308'].includes(input.redirectType)) {
    if (!urlTo) {
      return 'url-to-empty';
    }
    if (urlTo.startsWith('#') || input.urlFrom.startsWith('#')) {
      return 'url-must-not-start-hash';
    }
    if (urlTo.split('#')[0] === input.urlFrom.split('#')[0]) {
      return 'url-to-same-as-from';
    }
  }
  if (input.redirectType !== '308') {
    return null;
  }
  if (!urlTo.startsWith('/')) {
    return 'url-to-must-start-slash';
  }
  const fromParams = input.urlFrom.match(/\/<.*?>/g) ?? [];
  for (const param of fromParams) {
    if (!urlTo.includes(param)) {
      return 'url-to-missing-param';
    }
  }
  const toParams = urlTo.match(/\/<.*?>/g) ?? [];
  for (const param of toParams) {
    if (!input.urlFrom.includes(param)) {
      return 'url-to-extra-param';
    }
  }
  if (urlTo === '/') {
    return 'url-to-homepage';
  }
  const normalized = urlTo.replace(/\/+$/, '');
  if (input.existingRouteUrls.some((route) => route.replace(/\/+$/, '') === normalized)) {
    return 'url-to-existing-page';
  }
  if (!input.routeIsValid) {
    return 'url-to-invalid';
  }
  return null;
}

/** Redirect name, translated by the caller (website_rewrite.py:145-149 `_generate_name`). */
export function generateRewriteName(input: {
  urlFrom: string;
  urlTo: string | false | null;
  redirectType: string;
}): string {
  if (input.redirectType === '404') {
    return `${input.urlFrom} not found`;
  }
  return `${input.urlFrom} to ${input.urlTo ?? ''}`;
}

/** Display name '<type> - <name>' (website_rewrite.py:140-143). */
export function computeRewriteDisplayName(input: { redirectType: string; name: string }): string {
  return `${input.redirectType} - ${input.name}`;
}

/** Default action on create: 404 without a target, 301 with one (website_rewrite.py:151-164). */
export function defaultRedirectType(urlTo: string | false | null | undefined): '404' | '301' {
  return urlTo ? '301' : '404';
}

/** Only 404 and 308 rewrites change the routing map (website_rewrite.py:181-187). */
export function rewriteNeedsRoutingInvalidation(redirectTypes: readonly string[]): boolean {
  return redirectTypes.some((type) => type === '308' || type === '404');
}

/**
 * The rewrite served for a request (ir_http.py:318-330 `_serve_redirect`):
 * 301/302 redirects whose url_from is the request path (with or without
 * trailing slash, with query string, or unslugged) or the website, ordered by
 * url_from descending.
 */
export function findServedRedirect(input: {
  requestPath: string;
  requestUri: string;
  noslugPath: string;
  currentWebsiteId: number | null;
  candidates: ReadonlyArray<{
    urlFrom: string;
    urlTo: string;
    redirectType: string;
    websiteId: number | null;
  }>;
}): { urlFrom: string; urlTo: string; redirectType: string; websiteId: number | null } | null {
  const accepted = new Set([
    input.requestUri,
    input.requestPath.replace(/\/+$/, ''),
    `${input.requestPath}/`,
    input.noslugPath,
  ]);
  const matches = input.candidates
    .filter((candidate) => candidate.redirectType === '301' || candidate.redirectType === '302')
    .filter(
      (candidate) => candidate.websiteId === null || candidate.websiteId === input.currentWebsiteId,
    )
    .filter((candidate) => accepted.has(candidate.urlFrom))
    .sort((left, right) =>
      left.urlFrom < right.urlFrom ? 1 : left.urlFrom > right.urlFrom ? -1 : 0,
    );
  return matches[0] ?? null;
}

/**
 * Whether the 'URL from' of a 301/302 rewrite exists (website_rewrite.py:79-92
 * `_compute_is_url_from_exist`): a page with that exact URL, else a matching
 * controller route on the stripped URL.
 */
export function computeIsUrlFromExist(input: {
  urlFrom: string;
  redirectType: string;
  pageExists: (url: string) => boolean;
  routeExists: (url: string) => boolean;
}): boolean {
  if (!input.urlFrom || !['301', '302'].includes(input.redirectType)) {
    return false;
  }
  if (input.pageExists(input.urlFrom)) {
    return true;
  }
  return input.routeExists(input.urlFrom.replace(/\/+$/, ''));
}
