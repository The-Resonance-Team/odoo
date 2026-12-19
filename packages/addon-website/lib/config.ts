// Configuration defaults and third-party tracker decisions of the Odoo 20
// `website` addon (addons/website/models/website.py).

/** Default CDN filters (website.py:47-56). */
export const DEFAULT_CDN_FILTERS = [
  '^/[^/]+/static/',
  '^/web/(css|js)/',
  '^/web/image',
  '^/web/content',
  '^/web/assets',
  '^/website/image/',
];

/** Website types and the module they install (website.py:61-66). */
export const WEBSITE_TYPE_MODULES = {
  ecommerce: 'website_sale',
  blog: 'website_blog',
  event: 'website_event',
  elearning: 'website_slides',
} as const;

/** Header search defaults (website.py:180-197). */
export const HEADER_SEARCH_DEFAULTS = {
  type: 'all',
  orderBy: 'name asc',
  limit: 30,
} as const;

/** Plausible analytics defaults (website.py:1485-1495). */
export const DEFAULT_PLAUSIBLE_SCRIPT_URL = 'https://plausible.io/js/plausible.js';
export const DEFAULT_PLAUSIBLE_SERVER = 'https://plausible.io';

/** Default lifetime of an inactive visitor before the cron removes it (website_visitor.py:336-347). */
export const DEFAULT_VISITOR_LIVE_DAYS = 60;

/** Sitemap limits and cache time (controllers/main.py:42-45). */
export const SITEMAP_LOC_PER_FILE = 45000;
export const SITEMAP_CACHE_HOURS = 12;

/** Consent is complete without a cookies bar or with the optional cookie accepted (website.py:2617-2630). */
export function allConsentsGranted(input: {
  cookiesBar: boolean;
  isAllowedOptionalCookie: boolean;
}): boolean {
  return !input.cookiesBar || input.isAllowedOptionalCookie;
}

/** Customer account policy of the settings, 'b2b' by default (res_config_settings.py:140-147). */
export function authSignupUninvited(value: string | false | null | undefined): string {
  return value || 'b2b';
}

/** Tracking is disabled for bots, and follows the record track flag for views and pages (website.py:1478-1483). */
export function isTrackingEnabled(input: {
  isBot: boolean;
  mainObjectModel: string;
  track: boolean;
}): boolean {
  if (input.isBot) {
    return false;
  }
  if (input.mainObjectModel === 'ir.ui.view' || input.mainObjectModel === 'website.page') {
    return input.track;
  }
  return true;
}
