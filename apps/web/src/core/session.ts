// Maps the session of the rewrite's API (GET /session) to the session info
// the copied Odoo web client reads from odoo.__session_info__ (session.js),
// using Odoo 20's field names (see web/static/src/core/user.js _makeUser).
//
// The user record is typed by the API's authentication augmentation, so the
// fields are read defensively and each one falls back to Odoo's empty value.

import { REGISTRY_HASH } from '../generated/registry-hash';

export interface ApiSession {
  readonly authenticated: boolean;
  readonly user: Readonly<Record<string, unknown>> | null;
  readonly expiresAt: string | null;
}

/** The subset of Odoo's session_info the web client reads at boot. */
export interface OdooSessionInfo {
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
  readonly user_companies: {
    readonly allowed_companies: Readonly<Record<string, unknown>>;
    readonly current_company: number | string | null;
  };
  readonly home_action_id: number | string | null;
  readonly show_effect: boolean;
  readonly db: string;
  readonly registry_hash: string;
  readonly server_version: string;
  readonly server_version_info: readonly (number | string)[];
  readonly web_tours: readonly unknown[];
  readonly tour_enabled: boolean;
  readonly authenticated: boolean;
  readonly expires_at: string | null;
}

const idOf = (value: unknown): number | string | null =>
  typeof value === 'number' || typeof value === 'string' ? value : null;

const recordOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const stringOf = (value: unknown): string | null => (typeof value === 'string' ? value : null);

export function toOdooSession(api: ApiSession): OdooSessionInfo {
  const user = api.user ?? {};
  const uid = api.authenticated ? idOf(user.id) : null;
  const name = String(user.name ?? user.displayName ?? user.email ?? '');
  const username = String(user.username ?? user.login ?? user.email ?? name);
  const companyId = idOf(user.companyId ?? user.company_id) ?? 1;
  const companyName = String(user.companyName ?? user.company_name ?? 'Odoo');
  const isAdmin = Boolean(user.is_admin ?? user.isAdmin ?? false);
  const isPublic = Boolean(user.is_public ?? user.isPublic ?? false);
  const isSystem = Boolean(user.is_system ?? user.isSystem ?? user.is_system_user ?? isAdmin);
  const isInternal = Boolean(
    user.is_internal_user ?? user.isInternalUser ?? (uid !== null && !isPublic),
  );
  const isRegular = Boolean(
    user.is_regular_user ?? user.isRegularUser ?? (isInternal && !isSystem),
  );
  return {
    uid,
    user_id: uid === null ? false : [uid, name],
    name,
    username,
    partner_id: idOf(user.partnerId ?? user.partner_id),
    partner_write_date: stringOf(user.partner_write_date ?? user.partnerWriteDate),
    is_admin: isAdmin,
    is_system: isSystem,
    is_public: isPublic,
    is_internal_user: isInternal,
    is_regular_user: isRegular,
    groups: recordOf(user.groups),
    user_context: recordOf(user.user_context ?? user.userContext),
    user_settings: recordOf(user.user_settings ?? user.userSettings),
    // The API does not expose companies yet. Odoo's client assumes one (its
    // navbar reads user.activeCompany), so the session carries a placeholder
    // company until GET /session names the real one.
    user_companies: {
      allowed_companies: { [companyId]: { id: companyId, name: companyName } },
      current_company: companyId,
    },
    home_action_id: idOf(user.home_action_id ?? user.homeActionId),
    show_effect: Boolean(user.show_effect ?? user.showEffect ?? false),
    // Odoo's server identity; the rewrite serves one database.
    db: 'odoo',
    registry_hash: REGISTRY_HASH,
    server_version: '20.0',
    server_version_info: [20, 0, 0, 'final', 0, ''],
    web_tours: [],
    tour_enabled: false,
    authenticated: api.authenticated,
    expires_at: api.expiresAt,
  };
}
