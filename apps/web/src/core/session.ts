// Maps the session_info of the rewrite's API (GET /session,
// /web/session/get_session_info) to what the copied Odoo web client reads from
// odoo.__session_info__ (session.js). The API serves Odoo 20's field names
// (addons/web/models/ir_http.py session_info); this module types them, fills
// Odoo's empty value for anything missing and keeps the client's required
// structures (view_info, user_companies) non-null.

import { REGISTRY_HASH } from '../generated/registry-hash';

/** One company of `user_companies.allowed_companies`. */
export interface SessionCompany {
  readonly id: number | string;
  readonly name: string;
  readonly sequence?: number | null;
  readonly child_ids?: readonly (number | string)[];
  readonly parent_id?: number | string | null;
  readonly currency_id?: number | string | null;
}

export interface UserCompanies {
  readonly current_company: number | string | null;
  readonly allowed_companies: Readonly<Record<string, SessionCompany>>;
  readonly disallowed_ancestor_companies?: Readonly<Record<string, SessionCompany>>;
}

export interface CurrencyInfo {
  readonly name: string;
  readonly symbol: string;
  readonly position?: string | null;
  readonly digits?: readonly [number, number];
}

export interface ViewInfo {
  readonly display_name: string;
  readonly icon: string;
  readonly multi_record: boolean;
}

/** The API's session_info. Every field is read defensively: older payloads are tolerated. */
export interface ApiSession {
  readonly authenticated?: boolean;
  readonly expires_at?: string | null;
  readonly uid?: number | string | null;
  readonly name?: string;
  readonly username?: string;
  readonly partner_id?: number | string | null;
  readonly partner_display_name?: string;
  readonly partner_write_date?: string | null;
  readonly is_admin?: boolean;
  readonly is_system?: boolean;
  readonly is_public?: boolean;
  readonly is_internal_user?: boolean;
  readonly is_regular_user?: boolean;
  readonly groups?: Readonly<Record<string, unknown>>;
  readonly user_context?: Readonly<Record<string, unknown>>;
  readonly user_settings?: Readonly<Record<string, unknown>>;
  readonly user_companies?: UserCompanies | null;
  readonly home_action_id?: number | string | null;
  readonly show_effect?: boolean;
  readonly db?: string;
  readonly registry_hash?: string;
  readonly server_version?: string;
  readonly server_version_info?: readonly (number | string)[];
  readonly currencies?: Readonly<Record<string, CurrencyInfo>>;
  readonly active_ids_limit?: number;
  readonly max_file_upload_size?: number;
  readonly quick_login?: boolean;
  readonly support_url?: string;
  readonly web_tours?: readonly unknown[];
  readonly tour_enabled?: boolean;
  readonly bundle_params?: Readonly<Record<string, string>>;
  readonly view_info?: Readonly<Record<string, ViewInfo>>;
  readonly translation_hash?: string;
  readonly test_mode?: boolean;
  readonly device_salt?: string | false;
  readonly profile_session?: unknown;
  readonly profile_collectors?: unknown;
  readonly profile_params?: unknown;
}

/** The subset of Odoo's session_info the web client reads at boot. */
export interface OdooSessionInfo extends ApiSession {
  readonly uid: number | string | null;
  readonly user_id: readonly [number | string, string] | false;
  readonly name: string;
  readonly username: string;
  readonly partner_id: number | string | null;
  readonly partner_write_date: string | null;
  readonly is_admin: boolean;
  readonly is_system: boolean;
  readonly is_public: boolean;
  readonly is_internal_user: boolean;
  readonly is_regular_user: boolean;
  readonly groups: Readonly<Record<string, unknown>>;
  readonly user_context: Readonly<Record<string, unknown>>;
  readonly user_settings: Readonly<Record<string, unknown>>;
  readonly user_companies: UserCompanies;
  readonly home_action_id: number | string | null;
  readonly show_effect: boolean;
  readonly db: string;
  readonly registry_hash: string;
  readonly server_version: string;
  readonly server_version_info: readonly (number | string)[];
  readonly currencies: Readonly<Record<string, CurrencyInfo>>;
  readonly active_ids_limit: number;
  readonly max_file_upload_size: number;
  readonly quick_login: boolean;
  readonly support_url: string;
  readonly web_tours: readonly unknown[];
  readonly tour_enabled: boolean;
  readonly bundle_params: Readonly<Record<string, string>>;
  readonly view_info: Readonly<Record<string, ViewInfo>>;
  readonly translation_hash: string;
  readonly test_mode: boolean;
  readonly device_salt: string | false;
  readonly authenticated: boolean;
  readonly expires_at: string | null;
}

const idOf = (value: unknown): number | string | null =>
  typeof value === 'number' || typeof value === 'string' ? value : null;

const recordOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const stringOf = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback;

const boolOf = (value: unknown, fallback = false): boolean =>
  typeof value === 'boolean' ? value : fallback;

const numberOf = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

/** Odoo's client assumes a current company (its navbar reads user.activeCompany). */
function companiesOf(api: ApiSession): UserCompanies {
  if (api.user_companies) return api.user_companies;
  const id = 1;
  return {
    current_company: id,
    allowed_companies: { [id]: { id, name: 'Odoo' } },
  };
}

/** The anonymous session used when the API is unreachable (a static build or frontend-only dev). */
export const ANONYMOUS_SESSION: ApiSession = {
  authenticated: false,
  expires_at: null,
  uid: null,
  is_public: true,
};

export function toOdooSession(api: ApiSession): OdooSessionInfo {
  const authenticated = boolOf(api.authenticated, api.uid !== undefined && api.uid !== null);
  const uid = authenticated ? idOf(api.uid) : null;
  const name = stringOf(api.name);
  const username = stringOf(api.username, name);
  return {
    ...api,
    uid,
    user_id: uid === null ? false : [uid, name],
    name,
    username,
    partner_id: idOf(api.partner_id),
    partner_display_name: stringOf(api.partner_display_name, name),
    partner_write_date: typeof api.partner_write_date === 'string' ? api.partner_write_date : null,
    is_admin: boolOf(api.is_admin),
    is_system: boolOf(api.is_system),
    is_public: boolOf(api.is_public),
    is_internal_user: boolOf(api.is_internal_user),
    is_regular_user: boolOf(api.is_regular_user),
    groups: recordOf(api.groups),
    user_context: recordOf(api.user_context),
    user_settings: recordOf(api.user_settings),
    user_companies: companiesOf(api),
    home_action_id: idOf(api.home_action_id),
    show_effect: boolOf(api.show_effect),
    db: stringOf(api.db, 'odoo'),
    // The API's hash covers the server registry; the generated one covers the
    // client assets. Either invalidates the client caches when it changes.
    registry_hash: stringOf(api.registry_hash, REGISTRY_HASH),
    server_version: stringOf(api.server_version, '20.0'),
    server_version_info: api.server_version_info ?? [20, 0, 0, 'final', 0, ''],
    currencies: recordOf(api.currencies) as OdooSessionInfo['currencies'],
    active_ids_limit: numberOf(api.active_ids_limit, 20000),
    max_file_upload_size: numberOf(api.max_file_upload_size, 128 * 1024 * 1024),
    quick_login: boolOf(api.quick_login, true),
    support_url: stringOf(api.support_url, 'https://www.odoo.com/buy'),
    web_tours: api.web_tours ?? [],
    tour_enabled: boolOf(api.tour_enabled),
    bundle_params: api.bundle_params ?? {},
    view_info: recordOf(api.view_info) as OdooSessionInfo['view_info'],
    translation_hash: stringOf(api.translation_hash),
    test_mode: boolOf(api.test_mode),
    device_salt: api.device_salt ?? false,
    authenticated,
    expires_at: typeof api.expires_at === 'string' ? api.expires_at : null,
  };
}
