/** Pre-dispatch decisions from http_routing's ir.http override. */

import { unquotePlus } from './url-codec';

export type FrontendCookie = { name: 'frontend_lang'; value: string };

export type FrontendDispatchPlan = {
  context: { lang: string };
  setCookie: FrontendCookie | null;
};

/**
 * `_frontend_pre_dispatch`: push the request language into the context and
 * refresh the `frontend_lang` cookie when it differs.
 */
export function planFrontendDispatch(
  langCode: string,
  cookieLang?: string | null,
): FrontendDispatchPlan {
  return {
    context: { lang: langCode },
    setCookie: cookieLang !== langCode ? { name: 'frontend_lang', value: langCode } : null,
  };
}

export type SlugRedirectPlan = { location: string; code: 301 } | null;

export type SlugRedirectInput = {
  method: string;
  /** Path built from the matched rule, or null when building failed. */
  builtPath: string | null;
  currentPath: string;
  /** url_code of the request language. */
  langUrlCode: string;
  isDefaultLang: boolean;
  /** Encoded request query args (appended by `redirect_query`). */
  queryString?: string;
};

/**
 * `_pre_dispatch`'s canonical-URL redirect: on GET/HEAD, when the slugged path
 * the rule builds differs from the current path, redirect there (301), adding
 * the language prefix for a non-default language and keeping the query.
 * The caller checks `is_frontend_multilang` first.
 */
export function planSlugRedirect(input: SlugRedirectInput): SlugRedirectPlan {
  if (input.method !== 'GET' && input.method !== 'HEAD') {
    return null;
  }
  if (input.builtPath == null) {
    return null;
  }
  const generatedPath = unquotePlus(input.builtPath);
  const currentPath = unquotePlus(input.currentPath);
  if (generatedPath === currentPath) {
    return null;
  }
  let location = input.builtPath;
  if (!input.isDefaultLang) {
    location = `/${input.langUrlCode}${location}`;
  }
  if (input.queryString) {
    location += `?${input.queryString}`;
  }
  return { location, code: 301 };
}
