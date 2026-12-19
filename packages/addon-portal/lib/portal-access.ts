import { urlEncode } from './url';

/**
 * Default of `access_url`, computed by `_compute_access_url`
 * (portal_mixin.py:30-32): the mixin returns `'#'` and concrete models
 * override it with their portal route.
 */
export const DEFAULT_ACCESS_URL = '#';

/**
 * Default of `access_warning`, computed by `_compute_access_warning`
 * (portal_mixin.py:26-28): an empty string unless a model overrides it.
 */
export const DEFAULT_ACCESS_WARNING = '';

/** One Odoo search-domain triple. */
export type AccessTokenDomainLeaf = readonly [
  field: 'access_token',
  operator: 'in' | 'not in',
  value: readonly string[],
];

/**
 * `_search_access_token` (portal_mixin.py:21-24). Only `in` and `not in` are
 * implemented; Odoo returns `NotImplemented` for every other operator, mapped
 * to `null` here.
 */
export function searchAccessToken(
  operator: string,
  value: readonly string[],
): readonly AccessTokenDomainLeaf[] | null {
  if (operator !== 'in' && operator !== 'not in') return null;
  return [['access_token', operator, value]];
}

/** The write the ensure-token helper needs, and the token to use. */
export interface AccessTokenPlan {
  /** Token usable by the caller. */
  readonly token: string;
  /** Whether the caller must write `access_token` first (clears the cache). */
  readonly write: boolean;
}

/**
 * `_portal_ensure_token` (portal_mixin.py:34-39): keep the current token, or
 * write a new one when it is empty. Odoo generates `str(uuid.uuid4())`; the
 * generated value is a caller input so this decision stays deterministic. The
 * write itself (and its cache-clearing effect) is the caller's.
 */
export function planAccessToken(
  current: string | false | null | undefined,
  generated: string,
): AccessTokenPlan {
  if (current) return { token: current, write: false };
  return { token: generated, write: true };
}

/** Inputs of `_get_share_url` (portal_mixin.py:41-72). */
export interface ShareUrlInput {
  /** The record's `access_url`. */
  readonly accessUrl: string;
  /** Send the `/mail/view` redirect URL instead of the portal share URL. */
  readonly redirect?: boolean;
  /** The record's model name, used by the redirect form. */
  readonly model?: string;
  /** The record id, used by the redirect form. */
  readonly resId?: number;
  /** Add the access token (defaults to true, like the Odoo parameter). */
  readonly shareToken?: boolean;
  /** `hasattr(self, 'access_token')`. */
  readonly hasAccessToken?: boolean;
  /** Current `access_token` value, if any (a Char is `false` when empty). */
  readonly accessToken?: string | false | null;
  /** Value to write when the token is missing (caller generates a uuid). */
  readonly generatedAccessToken?: string;
  /** Partner id whose chatter hash is added. */
  readonly pid?: number | null;
  /** `_sign_token(pid)` result. Required when `pid` is set. */
  readonly hash?: string | null;
  /** `partner.signup_get_auth_param()[partner.id]` values. */
  readonly signupAuthParams?: Readonly<Record<string, string>> | null;
}

/** The URL and the token write the caller has to perform, if any. */
export interface ShareUrlPlan {
  readonly url: string;
  readonly tokenToWrite: string | null;
}

/**
 * `_get_share_url` (portal_mixin.py:41-72). `check_access('read')` before
 * reading the token is the caller's; the returned URL always ends with `?`
 * even when no parameter is present, exactly like Odoo's `'%s?%s'` format.
 */
export function buildShareUrl(input: ShareUrlInput): ShareUrlPlan {
  const params: Record<string, string | number> = {};
  if (input.redirect) {
    params.model = input.model ?? '';
    params.res_id = input.resId ?? 0;
  }

  let tokenToWrite: string | null = null;
  if ((input.shareToken ?? true) && input.hasAccessToken) {
    const plan = planAccessToken(input.accessToken, input.generatedAccessToken ?? '');
    params.access_token = plan.token;
    if (plan.write) tokenToWrite = plan.token;
  }
  if (input.pid) {
    params.pid = input.pid;
    params.hash = input.hash ?? '';
  }
  if (input.signupAuthParams) {
    Object.assign(params, input.signupAuthParams);
  }

  const base = input.redirect ? '/mail/view' : input.accessUrl;
  return { url: `${base}?${urlEncode(params)}`, tokenToWrite };
}

/** Inputs of `get_portal_url` (portal_mixin.py:121-147). */
export interface PortalUrlInput {
  readonly accessUrl: string;
  /** Appended to the access URL before the query string. */
  readonly suffix?: string | null;
  readonly shareToken?: boolean;
  readonly accessToken?: string | false | null;
  readonly generatedAccessToken?: string;
  readonly reportType?: string | null;
  readonly download?: boolean;
  readonly queryString?: string | null;
  readonly anchor?: string | null;
}

/**
 * `get_portal_url` (portal_mixin.py:121-147). Odoo concatenates the query
 * parts without quoting them; `query_string` loses its leading `&`s. The token
 * write is planned but left to the caller.
 */
export function getPortalUrl(input: PortalUrlInput): ShareUrlPlan {
  let url = input.accessUrl + (input.suffix ?? '');
  const queryParams: string[] = [];

  let tokenToWrite: string | null = null;
  if (input.shareToken ?? true) {
    const plan = planAccessToken(input.accessToken, input.generatedAccessToken ?? '');
    queryParams.push(`access_token=${plan.token}`);
    if (plan.write) tokenToWrite = plan.token;
  }
  if (input.reportType) queryParams.push(`report_type=${input.reportType}`);
  if (input.download) queryParams.push('download=true');
  if (input.queryString) queryParams.push(input.queryString.replace(/^&+/, ''));
  if (queryParams.length) url += `?${queryParams.join('&')}`;
  if (input.anchor) url += `#${input.anchor}`;

  return { url, tokenToWrite };
}

/**
 * `action_share` context merge (portal_mixin.py:114-119): the active record
 * keys, overridden by the action's `literal_eval` context. The Python literal
 * is parsed by the caller and passed as a record.
 */
export function buildShareActionContext(
  activeId: number,
  activeModel: string,
  actionContext: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  return { active_id: activeId, active_model: activeModel, ...actionContext };
}

/** The URL action Odoo returns instead of the backend form. */
export interface AccessUrlAction {
  readonly kind: 'url';
  readonly url: string;
  readonly target: 'self';
  readonly resId: number;
}

/** Odoo falls back to `super()._get_access_action(...)` for this result. */
export interface SuperAccessAction {
  readonly kind: 'super';
}

/** Result of `_get_access_action` (portal_mixin.py:74-112). */
export type AccessAction = AccessUrlAction | SuperAccessAction;

/** Inputs of `_get_access_action` (portal_mixin.py:74-112). */
export interface AccessActionInput {
  /** `access_uid` parameter, if any. */
  readonly accessUid?: number | null;
  /** `force_website` parameter. */
  readonly forceWebsite?: boolean;
  /** `check_access('read')` outcome on the record as `access_uid`'s user. */
  readonly accessUidAllowed?: boolean;
  /** `user.share` of the resolved user. */
  readonly userShare?: boolean;
  /** `check_access('read')` outcome on the record as the resolved user. */
  readonly accessAllowed?: boolean;
  /** The record's `access_url`. */
  readonly accessUrl: string;
  /** `_get_share_url()` result. */
  readonly shareUrl: string;
  readonly resId: number;
}

/**
 * `_get_access_action` (portal_mixin.py:74-112). A failed access check as
 * `access_uid` returns `super`; for a share user (or forced website) a failed
 * read returns the raw access URL only when forced, otherwise `super`.
 */
export function getAccessAction(input: AccessActionInput): AccessAction {
  const urlAction = (url: string): AccessUrlAction => ({
    kind: 'url',
    url,
    target: 'self',
    resId: input.resId,
  });

  if (input.accessUid && !input.accessUidAllowed) return { kind: 'super' };
  if (input.userShare || input.forceWebsite) {
    if (input.accessAllowed) return urlAction(input.shareUrl);
    if (input.forceWebsite) return urlAction(input.accessUrl);
  }
  return { kind: 'super' };
}
