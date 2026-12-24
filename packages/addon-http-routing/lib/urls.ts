/** URL localization tools from http_routing's ir.http override. */

import { resolveLangUrlCode } from './langs';
import type { RoutingEndpoint } from './routing';
import { joinUrl, partition, quotePlus, splitUrl } from './url-codec';

/**
 * Resolve a path to its routing endpoint, or null when no rule matches.
 * The caller owns the router; this is the only seam these helpers need.
 */
export type EndpointResolver = (
  path: string,
  queryString: string | null,
) => RoutingEndpoint | null | undefined;

/**
 * `_is_multilang_url`: whether the URL content is translatable.
 *
 * A path with a language prefix is first stripped of it; /static/ and /web/
 * are never multilang; an unmatched path is multilang; a matched endpoint is
 * multilang when it is a website endpoint and either multilang is explicit or
 * it is an http endpoint. Resolver failures count as not multilang.
 */
export function isMultilangUrl(
  localUrl: string,
  langUrlCodes: readonly string[],
  resolveEndpoint: EndpointResolver,
): boolean {
  let url = localUrl;
  const segments = url.split('/');
  if (segments.length > 1 && langUrlCodes.includes(segments[1])) {
    segments.splice(1, 1);
    url = segments.join('/');
  }
  const hashless = url.split('#')[0];
  const [path, queryString] = hashless.split('?');
  if (path.includes('/static/') || path.startsWith('/web/')) {
    return false;
  }
  try {
    const endpoint = resolveEndpoint(path, queryString ?? null);
    if (!endpoint) {
      return true;
    }
    const routing = endpoint.routing;
    return Boolean(routing.website) && (routing.multilang ?? routing.type === 'http');
  } catch {
    return false;
  }
}

export type UrlLangInput = {
  pathOrUri: string;
  /** Must be the lang `code` (or a placeholder such as `[lang]`). */
  langCode?: string | null;
  contextLang: string;
  requestPath: string;
  langUrlCodes: readonly string[];
  urlCodeByCode: Readonly<Record<string, string>>;
  defaultUrlCode: string;
  /** Multilang decision for the joined location (`isMultilangUrl`). */
  isMultilang: (location: string) => boolean;
};

/**
 * `_url_lang`: make a relative URL absolute and add or remove the language
 * prefix. Absolute, invalid and (without a forced language) empty URLs are
 * returned as-is. The language is untouched when only one is installed unless
 * `langCode` is provided.
 */
export function urlLang(input: UrlLangInput): string {
  let location = input.pathOrUri.trim();
  const forceLang = input.langCode != null;
  const parts = splitUrl(location);
  if (!parts.scheme && !parts.netloc && (parts.path || forceLang)) {
    location = joinUrl(input.requestPath, location);
    const langCode = input.langCode || input.contextLang;
    const langUrlCode = resolveLangUrlCode(langCode, input.urlCodeByCode, input.langUrlCodes);
    if ((input.langUrlCodes.length > 1 || forceLang) && input.isMultilang(location)) {
      const [path, separator, queryString] = partition(location, '?');
      const segments = path.split('/');
      if (segments.length > 1 && input.langUrlCodes.includes(segments[1])) {
        if (forceLang) {
          segments[1] = langUrlCode;
        } else if (segments[1] === input.defaultUrlCode) {
          segments.splice(1, 1);
        }
      } else if (langUrlCode !== input.defaultUrlCode || forceLang) {
        segments.splice(1, 0, langUrlCode);
        if (!segments[segments.length - 1]) {
          segments.pop();
        }
      }
      location = segments.join('/') + separator + queryString;
    }
  }
  return location;
}

/** `_url_for`: the rewriting entry point, same body as `_url_lang`. */
export function urlFor(input: UrlLangInput): string {
  return urlLang(input);
}

export type UrlLocalizedInput = {
  /** URL to localize; when falsy the request path and query are used. */
  url?: string | null;
  requestPath: string;
  /** `keep_query()` result for the current request. */
  queryString?: string;
  langUrlCode: string;
  isDefaultLang: boolean;
  forceDefaultLang?: boolean;
  canonicalDomain?: string | null;
  /**
   * The matched rule rebuilt for the target language, or null when matching
   * or building failed (Odoo then quotes the URL as-is).
   */
  rebuiltPath?: string | null;
};

/**
 * `_url_localized`: prefix the language when it is not the default (or when
 * forced), keep the query string, and join the canonical domain when given.
 * Matching the URL and building the slugged path stay with the caller.
 */
export function urlLocalized(input: UrlLocalizedInput): string {
  let url = input.url;
  if (!url) {
    const query = input.queryString ?? '';
    url = input.requestPath + (query ? `?${query}` : '');
  }
  const [urlPath, separator, queryString] = partition(url, '?');
  let path = input.rebuiltPath ?? quotePlus(urlPath, '/');
  if (input.forceDefaultLang || !input.isDefaultLang) {
    path = `/${input.langUrlCode}${path !== '/' ? path : ''}`;
  }
  if (input.canonicalDomain) {
    return joinUrl(input.canonicalDomain, path);
  }
  return path + separator + queryString;
}
