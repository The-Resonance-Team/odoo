/**
 * The multilingual part of http_routing's `ir.http._match`: decide between
 * continuing, redirecting, rewriting the path and a frontend 404 from plain
 * request values. The request object, cookies, router and response stay with
 * the caller.
 */

import { defaultLangCode, nearestLang, urlCodesByLang, langCodesByUrlCode } from './langs';
import type { LangLike } from './langs';
import { endpointIsFrontend, endpointIsFrontendMultilang } from './routing';
import type { RoutingInfo } from './routing';

/** `ir.http.rerouting_limit` used by website redirect handling. */
export const REROUTING_LIMIT = 10;

export type LangMatchInput = {
  path: string;
  /** HTTP method, e.g. `GET` or `POST`. */
  method: string;
  /** `hasattr(request, 'is_frontend')`: the URL was already rewritten. */
  alreadyRewritten: boolean;
  /** Whether the router matched the path on the first attempt. */
  matched: boolean;
  /** Routing metadata of the matched rule. */
  routing?: RoutingInfo;
  /** Frontend languages, in the order Odoo resolves them (by name). */
  langs: readonly LangLike[];
  cookieLang?: string | null;
  contextLang?: string | null;
  /** `ir.default` value for `res.partner.lang`, when set. */
  preferredDefaultLang?: string | null;
  isBot?: boolean;
};

export type LangMatchPlan =
  /** Already rewritten: the caller matches the path directly. */
  | { kind: 'passthrough' }
  /** A non-frontend endpoint matched: no language handling. */
  | { kind: 'matched' }
  | {
      kind: 'redirect';
      location: string;
      code: 301 | 303;
      /** Value for the `frontend_lang` cookie, or null. */
      cookie: string | null;
      /** Whether `redirect_query` appends the request query args. */
      appendQuery: boolean;
    }
  /** Rewrite the path (drop the language) and match it again. */
  | { kind: 'rewrite'; path: string; langCode: string | null }
  /** Keep the path and match it again. */
  | { kind: 'continue'; path: string; langCode: string | null };

/** Python `str.split(sep, maxsplit)`. */
function splitMax(value: string, separator: string, maxsplit: number): string[] {
  const parts: string[] = [];
  let start = 0;
  while (parts.length < maxsplit) {
    const index = value.indexOf(separator, start);
    if (index === -1) {
      break;
    }
    parts.push(value.slice(start, index));
    start = index + separator.length;
  }
  parts.push(value.slice(start));
  return parts;
}

/** `_match`'s language decision, steps 1 to 9 of its docstring. */
export function planLangMatch(input: LangMatchInput): LangMatchPlan {
  if (input.alreadyRewritten) {
    return { kind: 'passthrough' };
  }
  const codes = input.langs.map((lang) => lang.code);
  const urlCodeByCode = urlCodesByLang(input.langs);
  const codeByUrlCode = langCodesByUrlCode(input.langs);

  let urlLangStr: string | null = '';
  let pathNoLang: string;
  let allowRedirect: boolean;

  if (!input.matched) {
    const parts = splitMax(input.path, '/', 2);
    urlLangStr = parts[1] ?? '';
    pathNoLang = `/${parts[2] ?? ''}`;
    allowRedirect = input.method !== 'POST';
  } else {
    const routing = input.routing;
    if (!routing) {
      throw new Error('routing is required when matched');
    }
    if (!endpointIsFrontend(routing)) {
      return { kind: 'matched' };
    }
    pathNoLang = input.path;
    allowRedirect = input.method !== 'POST' && endpointIsFrontendMultilang(routing);
  }

  if (allowRedirect && input.path.includes('//')) {
    return {
      kind: 'redirect',
      location: input.path.replaceAll('//', '/'),
      code: 301,
      cookie: null,
      appendQuery: false,
    };
  }

  const nearestUrlLang = nearestLang(codeByUrlCode[urlLangStr] ?? urlLangStr, codes);
  const cookieLang = nearestLang(input.cookieLang, codes);
  const contextLang = nearestLang(input.contextLang, codes);
  const defaultLang = defaultLangCode(input.preferredDefaultLang, codes);
  const chosenLang = nearestUrlLang ?? cookieLang ?? contextLang ?? defaultLang;
  const requestUrlCode = chosenLang ? (urlCodeByCode[chosenLang] ?? chosenLang) : null;
  const defaultUrlCode = defaultLang ? (urlCodeByCode[defaultLang] ?? defaultLang) : null;
  if (!nearestUrlLang) {
    urlLangStr = null;
  }

  // /1-2: no language in the URL, default language.
  if (!urlLangStr && chosenLang === defaultLang) {
    return { kind: 'continue', path: input.path, langCode: chosenLang };
  }
  // /3: no language in the URL, user-agent is a bot.
  if (!urlLangStr && input.isBot) {
    return { kind: 'continue', path: input.path, langCode: defaultLang };
  }
  // /4: no language in the URL and no redirect allowed (e.g. POST).
  if (!urlLangStr && !allowRedirect) {
    return { kind: 'continue', path: input.path, langCode: chosenLang };
  }
  // /5: missing language in the URL: /home -> /fr/home (303).
  if (!urlLangStr) {
    return {
      kind: 'redirect',
      location: `/${requestUrlCode}${input.path}`,
      code: 303,
      cookie: chosenLang,
      appendQuery: true,
    };
  }
  // /6: default language in the URL: /en/home -> /home (303).
  if (urlLangStr === defaultUrlCode && allowRedirect) {
    return {
      kind: 'redirect',
      location: pathNoLang,
      code: 303,
      cookie: defaultLang,
      appendQuery: true,
    };
  }
  // /7: language alias in the URL: /fr_FR/home -> /fr/home (301).
  if (urlLangStr !== requestUrlCode && allowRedirect) {
    return {
      kind: 'redirect',
      location: `/${requestUrlCode}${pathNoLang}`,
      code: 301,
      cookie: chosenLang,
      appendQuery: true,
    };
  }
  // /8: homepage with a trailing slash: /fr/ -> /fr (301).
  if (input.path === `/${urlLangStr}/` && allowRedirect) {
    return {
      kind: 'redirect',
      location: input.path.slice(0, -1),
      code: 301,
      cookie: defaultLang,
      appendQuery: true,
    };
  }
  // /9: valid language in the URL: rewrite without it.
  if (urlLangStr === requestUrlCode) {
    return { kind: 'rewrite', path: pathNoLang, langCode: chosenLang };
  }
  return { kind: 'continue', path: input.path, langCode: chosenLang };
}

/** The re-match after a rewrite: a NotFound becomes a frontend 404 page. */
export function planRematch(matched: boolean): { kind: 'matched' } | { kind: 'notFoundFrontend' } {
  return matched ? { kind: 'matched' } : { kind: 'notFoundFrontend' };
}
