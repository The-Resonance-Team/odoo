import type { SessionRecord } from '@nestjs/authentication';

// Types @CurrentUser() and @CurrentSession() in this app: the Prisma user the
// session guard resolves, and the stored session record.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: SessionUser;
    session: SessionRecord;
  }
}

/** The signed-in user of one session, as the session guard loads it from Prisma. */
export interface SessionUser {
  readonly id: bigint;
  readonly login: string;
  readonly name: string;
  readonly partnerId: bigint;
  readonly defaultCompanyId: bigint;
  /** UserCredential.version: the session is only valid while it matches. */
  readonly credentialVersion: number;
}

/** One company entry of Odoo's `user_companies.allowed_companies`. */
export interface SessionCompany {
  readonly id: number;
  readonly name: string;
  readonly sequence: number | null;
  readonly child_ids: number[];
  readonly parent_id: number | null;
  readonly currency_id: number | null;
}

/** Odoo's `user_companies`: the default company and every company the user may use. */
export interface UserCompanies {
  readonly current_company: number;
  readonly allowed_companies: Record<string, SessionCompany>;
  readonly disallowed_ancestor_companies: Record<string, Omit<SessionCompany, 'currency_id'>>;
}

/** One entry of `currencies`, as res.currency.get_all_currencies() returns it. */
export interface CurrencyInfo {
  readonly name: string;
  readonly symbol: string;
  readonly position: string | null;
  /** Odoo's `digits`: [precision, decimal_places]. */
  readonly digits: readonly [number, number];
}

/** One entry of `view_info`, as ir.ui.view.get_view_info() returns it. */
export interface ViewInfo {
  readonly display_name: string;
  readonly icon: string;
  readonly multi_record: boolean;
}

/**
 * Odoo 20's session_info (addons/web/models/ir_http.py:session_info) for the
 * fields the copied web client reads, plus the two rewrite extras
 * (`authenticated`, `expires_at`) the frontend maps from this API.
 */
export interface SessionInfo {
  readonly authenticated: boolean;
  readonly expires_at: string | null;
  readonly uid: number | null;
  readonly device_salt: false;
  readonly is_system: boolean;
  readonly is_admin: boolean;
  readonly is_public: boolean;
  readonly is_internal_user: boolean;
  readonly is_regular_user: boolean;
  readonly user_context: Record<string, unknown>;
  readonly db: string;
  readonly registry_hash: string;
  readonly user_settings: Record<string, unknown>;
  readonly server_version: string;
  readonly server_version_info: readonly (number | string)[];
  readonly support_url: string;
  readonly name: string;
  readonly username: string;
  readonly quick_login: boolean;
  readonly partner_write_date: string | null;
  readonly partner_display_name: string;
  readonly partner_id: number | null;
  readonly active_ids_limit: number;
  readonly profile_session: null;
  readonly profile_collectors: null;
  readonly profile_params: null;
  readonly max_file_upload_size: number;
  readonly home_action_id: number | null;
  readonly currencies: Record<string, CurrencyInfo>;
  readonly bundle_params: { readonly lang: string };
  readonly translation_hash: string;
  readonly test_mode: boolean;
  readonly view_info: Record<string, ViewInfo>;
  readonly groups: Record<string, boolean>;
  readonly user_companies?: UserCompanies;
  readonly show_effect?: boolean;
}
