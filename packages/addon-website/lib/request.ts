// Request decisions of the Odoo 20 `website` addon (addons/website/models/ir_http.py).

/**
 * Current website id (ir_http.py:185-203, inner `get_current_website_id`): the
 * session's forced website wins when it exists, then the context website.
 * A forced website that no longer exists is dropped from the session.
 */
export function getCurrentWebsiteId(input: {
  forcedWebsiteId: number | null | undefined;
  contextWebsiteId: number | null | undefined;
  allWebsiteIds: readonly number[];
}): { websiteId: number | null; dropForcedWebsite: boolean } {
  if (input.forcedWebsiteId) {
    if (input.allWebsiteIds.includes(input.forcedWebsiteId)) {
      return { websiteId: input.forcedWebsiteId, dropForcedWebsite: false };
    }
    if (input.contextWebsiteId && input.allWebsiteIds.includes(input.contextWebsiteId)) {
      return { websiteId: input.contextWebsiteId, dropForcedWebsite: true };
    }
    return { websiteId: null, dropForcedWebsite: true };
  }
  if (input.contextWebsiteId && input.allWebsiteIds.includes(input.contextWebsiteId)) {
    return { websiteId: input.contextWebsiteId, dropForcedWebsite: false };
  }
  return { websiteId: null, dropForcedWebsite: false };
}

/** The visitor is the website's public user (website.py:1599-1601 `is_public_user`). */
export function isPublicUser(userId: number, websiteUserId: number): boolean {
  return userId === websiteUserId;
}

/**
 * Public user chosen by `_auth_method_public` (ir_http.py:170-182): a
 * logged-in session keeps its user; otherwise the website public user is used
 * when the website exists, falling back to the default public user.
 */
export function getPublicUserForAuth(input: {
  sessionUid: number | null | undefined;
  websitePublicUserId: number | null | undefined;
  defaultPublicUserId: number;
}): { userId: number; usedWebsiteUser: boolean } {
  if (input.sessionUid) {
    return { userId: input.sessionUid, usedWebsiteUser: false };
  }
  if (input.websitePublicUserId) {
    return { userId: input.websitePublicUserId, usedWebsiteUser: true };
  }
  return { userId: input.defaultPublicUserId, usedWebsiteUser: false };
}

/**
 * Default language of the request (ir_http.py:274-279 `_get_default_lang`):
 * the website default language when there is a website, else the base default.
 */
export function getDefaultLang(input: {
  websiteDefaultLangCode: string | null | undefined;
  fallbackLangCode: string;
}): string {
  return input.websiteDefaultLangCode || input.fallbackLangCode;
}

export interface CookieDecision {
  allowed: boolean;
  /** True when an old non-dict cookie must be cleared. */
  clearCookie?: boolean;
}

/**
 * Optional cookie acceptance (ir_http.py:427-447 `_is_allowed_cookie`): always
 * allowed without a cookies bar, otherwise the 'optional' entry of the
 * website_cookies_bar cookie decides; a legacy non-dict cookie is cleared.
 */
export function isAllowedCookie(input: {
  baseResult: boolean;
  cookieType: string;
  cookiesBar: boolean;
  acceptedCookieTypes: unknown;
}): CookieDecision {
  if (!input.baseResult || input.cookieType !== 'optional') {
    return { allowed: input.baseResult };
  }
  if (!input.cookiesBar) {
    return { allowed: true };
  }
  if (
    input.acceptedCookieTypes === null ||
    typeof input.acceptedCookieTypes !== 'object' ||
    Array.isArray(input.acceptedCookieTypes)
  ) {
    return { allowed: false, clearCookie: true };
  }
  const accepted = input.acceptedCookieTypes as Record<string, unknown>;
  if ('optional' in accepted) {
    return { allowed: Boolean(accepted.optional) };
  }
  return { allowed: false };
}
