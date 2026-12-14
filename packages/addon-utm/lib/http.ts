// Pure port of the UTM cookie dispatch decision.
// Source: odoo-old/addons/utm/models/ir_http.py
//   get_utm_domain_cookies :10-12
//   _set_utm              :14-21
// Response.load, response.set_cookie and the request object stay in the caller.

import { TRACKING_FIELDS } from './mixin';

/** `max_age=31 * 24 * 3600` (ir_http.py:21), in seconds. */
export const UTM_COOKIE_MAX_AGE = 31 * 24 * 3600;

export interface UtmCookiePlan {
  readonly cookieName: string;
  readonly value: string;
  readonly maxAge: number;
  readonly domain: string;
}

/**
 * `_set_utm` (ir_http.py:14-21): for each tracking field whose URL parameter
 * is present, set the cookie only when it differs from the dispatched value.
 * `domain` is `request.httprequest.host` (ir_http.py:10-12).
 */
export function planUtmCookies(
  params: Readonly<Record<string, string>>,
  cookies: Readonly<Record<string, string | undefined>>,
  domain: string,
): UtmCookiePlan[] {
  const plan: UtmCookiePlan[] = [];
  for (const { urlParameter, cookieName } of TRACKING_FIELDS) {
    if (!Object.hasOwn(params, urlParameter)) {
      continue;
    }
    const value = params[urlParameter];
    if (cookies[cookieName] !== value) {
      plan.push({ cookieName, value, maxAge: UTM_COOKIE_MAX_AGE, domain });
    }
  }
  return plan;
}
