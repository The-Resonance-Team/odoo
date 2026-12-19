/**
 * `_get_translation_frontend_modules_name` (ir_http.py:11-14): the base
 * modules plus `portal`.
 */
export function getFrontendTranslationModules(base: readonly string[]): string[] {
  return [...base, 'portal'];
}

/**
 * The portal keys of `get_frontend_session_info` (ir_http.py:16-22): tour
 * state is only exposed for a logged-in session (`request.session.uid`), and
 * the current tour only when tours are enabled. Other session-info keys come
 * from the caller's `super()`.
 */
export function getFrontendSessionInfo(input: {
  readonly uid: number | null;
  readonly tourEnabled: boolean;
  readonly currentTour: string | null;
}): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  if (input.uid) {
    result.tour_enabled = input.tourEnabled;
    if (input.tourEnabled) result.current_tour = input.currentTour;
  }
  return result;
}

/** Inputs of `_prepare_environment` (ir_qweb.py:11-25). */
export interface PortalQwebEnvironmentInput {
  /** `irQweb.env.context.get('minimal_qcontext')`. */
  readonly minimalQcontext: boolean;
  /** The rendering context, iterated in insertion order. */
  readonly context: Readonly<Record<string, unknown>>;
  /** `is_html_empty` is a function in Odoo; its result for the value. */
  readonly isHtmlEmpty: boolean;
  /** `res.lang._get_frontend()` (a lazy in Odoo, resolved here). */
  readonly frontendLanguages: readonly string[];
}

/**
 * `_prepare_environment` (ir_qweb.py:11-25): unless the context is minimal,
 * set `is_html_empty` and `frontend_languages`, then add every context key
 * that is not already present (dict `setdefault`). The `super()` values are
 * the input record.
 */
export function buildPortalQwebValues(
  values: Readonly<Record<string, unknown>>,
  input: PortalQwebEnvironmentInput,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...values };
  if (input.minimalQcontext) return result;
  result.is_html_empty = input.isHtmlEmpty;
  result.frontend_languages = input.frontendLanguages;
  for (const [key, value] of Object.entries(input.context)) {
    if (!(key in result)) result[key] = value;
  }
  return result;
}

/** The outcome of the access check around API-key creation. */
export type ApiKeyAccessPlan =
  | { readonly action: 'allow' }
  | { readonly action: 'raise'; readonly message: string }
  | { readonly action: 'reraise' };

/**
 * The `except AccessError` branch of `check_access_make_key`
 * (res_users_apikeys_description.py:11-20). Assumes `super()` raised: with
 * `portal.allow_api_keys` a portal user is allowed, another user gets the
 * `AccessError` message, and without the setting the original error is
 * re-raised. The settings lookup and `_is_portal` are caller inputs.
 */
export function planCheckAccessMakeKey(input: {
  readonly allowApiKeys: boolean;
  readonly isPortal: boolean;
}): ApiKeyAccessPlan {
  if (!input.allowApiKeys) return { action: 'reraise' };
  if (input.isPortal) return { action: 'allow' };
  return { action: 'raise', message: 'Only internal and portal users can create API keys' };
}

/** The portal card values `_filter_visible_portal_cards` reads (portal_entry.py:20-21). */
export interface PortalEntryCard {
  readonly isConfigCard: boolean;
  readonly placeholderCount: string | null;
}

/**
 * `_filter_visible_portal_cards` (portal_entry.py:20-21): config cards with
 * no placeholder count. `placeholder_count` is a Char, so `'0'` is truthy
 * and only empty/null is filtered out.
 */
export function filterVisiblePortalCards<T extends PortalEntryCard>(entries: readonly T[]): T[] {
  return entries.filter((entry) => entry.isConfigCard && !entry.placeholderCount);
}

/**
 * Field defaults of `portal.entry` (portal_entry.py:4-18): sequence `'999'`,
 * category `common_category`, shown in the portal, not a config card.
 */
export const PORTAL_ENTRY_DEFAULTS = {
  sequence: '999',
  category: 'common_category',
  show_in_portal: true,
  is_config_card: false,
} as const;
