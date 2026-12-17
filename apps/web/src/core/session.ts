// Maps the session of the rewrite's API (GET /session) to the session info
// the copied Odoo web client reads from odoo.__session_info__ (session.js).
//
// The user record is typed by the API's authentication augmentation, so the
// fields are read defensively and each one falls back to Odoo's empty value.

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
  readonly is_admin: boolean;
  readonly is_system_user: boolean;
  readonly is_public_user: boolean;
  readonly group_ids: readonly number[];
  readonly user_settings: Readonly<Record<string, unknown>>;
  /** Context the server applies to every request; the client extends it. */
  readonly user_context: Readonly<Record<string, unknown>>;
  /** Odoo's client requires at least the current company (see _makeUser). */
  readonly user_companies: {
    readonly allowed_companies: Readonly<Record<string, unknown>>;
    readonly current_company: number | string;
  };
  readonly db: string;
  /** Cache namespace of the asset registry (the IndexedDB names). */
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

const idsOf = (value: unknown): number[] =>
  Array.isArray(value) ? value.filter((id): id is number => typeof id === 'number') : [];

export function toOdooSession(api: ApiSession): OdooSessionInfo {
  const user = api.user ?? {};
  const uid = api.authenticated ? idOf(user.id) : null;
  const name = String(user.name ?? user.displayName ?? user.email ?? '');
  const username = String(user.username ?? user.email ?? name);
  const companyId = idOf(user.companyId ?? user.company_id) ?? 1;
  const companyName = String(user.companyName ?? user.company_name ?? 'Odoo');
  return {
    uid,
    user_id: uid === null ? false : [uid, name],
    name,
    username,
    partner_id: idOf(user.partnerId ?? user.partner_id),
    is_admin: Boolean(user.isAdmin ?? user.is_admin ?? false),
    is_system_user: Boolean(user.isSystemUser ?? user.is_system_user ?? user.isAdmin ?? false),
    is_public_user: false,
    group_ids: idsOf(user.groupIds ?? user.group_ids),
    user_settings: {},
    user_context: {},
    // The API does not expose companies yet. Odoo's client assumes one (its
    // navbar reads user.activeCompany), so the session carries a placeholder
    // company until GET /session names the real one.
    user_companies: {
      allowed_companies: { [companyId]: { id: companyId, name: companyName } },
      current_company: companyId,
    },
    // Odoo's server identity; the rewrite serves one database.
    db: 'odoo',
    registry_hash: 'odoo-rewrite',
    server_version: '20.0',
    server_version_info: [20, 0, 0, 'final', 0, ''],
    web_tours: [],
    tour_enabled: false,
    authenticated: api.authenticated,
    expires_at: api.expiresAt,
  };
}
