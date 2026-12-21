import { createHash } from 'node:crypto';

import { computePartnerDisplayName } from '@odoo/addon-base';
import { PrismaService } from '@odoo/pkg-db';

import { ANONYMOUS_ACCESS, accessFlagsOf } from './session.access';
import { currenciesOf, userCompaniesOf } from './session.companies';

import type { SessionInfo, SessionUser, ViewInfo } from './session.types';

const DEFAULT_LANGUAGE = 'en_US';
/** odoo.http.DEFAULT_MAX_CONTENT_LENGTH (128 MiB), the web.max_file_upload_size default. */
const DEFAULT_MAX_FILE_UPLOAD_SIZE = 128 * 1024 * 1024;
const DEFAULT_ACTIVE_IDS_LIMIT = 20000;
export const SERVER_VERSION = '20.0';
export const SERVER_VERSION_INFO = [20, 0, 0, 'final', 0, ''] as const;
const SUPPORT_URL = 'https://www.odoo.com/buy';

/** ir.ui.view._get_view_info() + get_view_info(): the view types the client registers. */
const VIEW_INFO: Record<string, ViewInfo> = {
  list: { display_name: 'List', icon: 'reorder', multi_record: true },
  form: { display_name: 'Form', icon: 'contact_mail', multi_record: false },
  graph: { display_name: 'Graph', icon: 'bar_chart', multi_record: true },
  pivot: { display_name: 'Pivot', icon: 'oi_view-pivot', multi_record: true },
  kanban: { display_name: 'Kanban', icon: 'oi_view-kanban', multi_record: true },
  calendar: { display_name: 'Calendar', icon: 'calendar_today', multi_record: true },
  search: { display_name: 'Search', icon: 'search', multi_record: true },
};

const CONFIG_KEYS = [
  'web.max_file_upload_size',
  'web.active_ids_limit',
  'web.quick_login',
] as const;

export interface SessionInfoOptions {
  /** The user the session guard authenticated, or null when anonymous. */
  readonly user: SessionUser | null;
  readonly expiresAt?: Date | null;
  /** The tenant database name, from the connection URL (ADR 0007). */
  readonly database: string;
}

/** The database name of a PostgreSQL connection URL, for the client's `db`. */
export function databaseNameFromUrl(url: string | undefined): string {
  if (!url) return 'odoo';
  try {
    return new URL(url).pathname.replace(/^\//, '') || 'odoo';
  } catch {
    return 'odoo';
  }
}

function toOdooDateTime(date: Date | null | undefined): string | null {
  if (!date) return null;
  return date.toISOString().replace('T', ' ').slice(0, 19);
}

/**
 * A stand-in for Odoo's registry sequence HMAC: a short digest of the web
 * registry rows' latest change and size. The client keys its menu and RPC
 * caches on it, so it must change when those rows do.
 */
export async function webRegistryHash(prisma: PrismaService): Promise<string> {
  const [menus, actions, views, roles] = await Promise.all([
    prisma.client.menu.aggregate({ _max: { updatedAt: true }, _count: true }),
    prisma.client.action.aggregate({ _max: { updatedAt: true }, _count: true }),
    prisma.client.view.aggregate({ _max: { updatedAt: true }, _count: true }),
    prisma.client.role.aggregate({ _max: { updatedAt: true }, _count: true }),
  ]);
  const state = [menus, actions, views, roles].map((row) => [
    row._max.updatedAt?.toISOString() ?? null,
    row._count,
  ]);
  return createHash('sha1').update(JSON.stringify(state)).digest('hex').slice(0, 16);
}

/** The language of the user (if installed) or the first installed one. */
async function resolveLanguage(prisma: PrismaService, preferred: string | null): Promise<string> {
  if (preferred) {
    const row = await prisma.client.language.findFirst({
      where: { code: preferred, active: true },
      select: { code: true },
    });
    if (row) return row.code;
  }
  const first = await prisma.client.language.findFirst({
    where: { active: true },
    orderBy: { id: 'asc' },
    select: { code: true },
  });
  return first?.code ?? DEFAULT_LANGUAGE;
}

async function configParameters(prisma: PrismaService): Promise<Map<string, string>> {
  const rows = await prisma.client.configurationParameter.findMany({
    where: { key: { in: [...CONFIG_KEYS] } },
    select: { key: true, value: true },
  });
  return new Map(rows.map((row) => [row.key, row.value ?? '']));
}

function intParameter(params: Map<string, string>, key: string, fallback: number): number {
  const value = Number.parseInt(params.get(key) ?? '', 10);
  return Number.isFinite(value) ? value : fallback;
}

function boolParameter(params: Map<string, string>, key: string, fallback: boolean): boolean {
  const value = params.get(key);
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

/** The authenticated half of session_info, read from the user's Prisma rows. */
async function userSessionInfo(
  prisma: PrismaService,
  user: SessionUser,
): Promise<Partial<SessionInfo>> {
  const record = await prisma.client.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      login: true,
      active: true,
      actionId: true,
      partner: {
        select: {
          id: true,
          name: true,
          type: true,
          isCompany: true,
          parentId: true,
          email: true,
          language: true,
          timezone: true,
          updatedAt: true,
          parent: { select: { name: true } },
          commercialPartner: { select: { name: true } },
        },
      },
      userSettings: { select: { id: true } },
    },
  });
  if (record === null || record.active === false) return {};
  const [access, lang, settings] = await Promise.all([
    accessFlagsOf(prisma, record.id),
    resolveLanguage(prisma, record.partner.language),
    // res.users.settings._find_or_create_for_user(): one row per user, made on first read.
    record.userSettings ??
      prisma.client.userSettings.upsert({
        where: { userId: record.id },
        create: { userId: record.id },
        update: {},
        select: { id: true },
      }),
  ]);
  const partnerId = Number(record.partner.id);
  const displayName = computePartnerDisplayName({
    id: record.partner.id,
    name: record.partner.name,
    type: record.partner.type,
    isCompany: record.partner.isCompany,
    parentId: record.partner.parentId,
    parentName: record.partner.parent?.name ?? null,
    commercialCompanyName: record.partner.commercialPartner?.name ?? null,
    email: record.partner.email,
  });
  const userCompanies = access.is_internal_user ? await userCompaniesOf(prisma, user) : undefined;
  return {
    uid: Number(record.id),
    ...access,
    user_context: { lang, tz: record.partner.timezone ?? false, uid: Number(record.id) },
    name: record.partner.name ?? record.login,
    username: record.login,
    partner_id: partnerId,
    partner_display_name: displayName,
    partner_write_date: toOdooDateTime(record.partner.updatedAt),
    home_action_id: record.actionId === null ? null : Number(record.actionId),
    user_settings: { id: Number(settings.id), user_id: { id: Number(record.id) } },
    bundle_params: { lang },
    ...(userCompanies === undefined ? {} : { user_companies: userCompanies, show_effect: true }),
  };
}

/**
 * Odoo 20's session_info for this API: the user half from the Prisma models,
 * the constant half from Odoo's defaults (the rewrite has no
 * ir.config_parameter overrides for most of them).
 */
export async function buildSessionInfo(
  prisma: PrismaService,
  options: SessionInfoOptions,
): Promise<SessionInfo> {
  const [params, currencies, registryHash] = await Promise.all([
    configParameters(prisma),
    currenciesOf(prisma),
    webRegistryHash(prisma),
  ]);
  const anonymousLang = await resolveLanguage(prisma, null);
  const common = {
    expires_at: options.expiresAt?.toISOString() ?? null,
    db: options.database,
    registry_hash: registryHash,
    server_version: SERVER_VERSION,
    server_version_info: SERVER_VERSION_INFO,
    support_url: SUPPORT_URL,
    quick_login: boolParameter(params, 'web.quick_login', true),
    active_ids_limit:
      intParameter(params, 'web.active_ids_limit', DEFAULT_ACTIVE_IDS_LIMIT) ||
      DEFAULT_ACTIVE_IDS_LIMIT,
    max_file_upload_size: intParameter(
      params,
      'web.max_file_upload_size',
      DEFAULT_MAX_FILE_UPLOAD_SIZE,
    ),
    currencies,
    translation_hash: '',
    test_mode: false,
    view_info: VIEW_INFO,
    device_salt: false as const,
    profile_session: null,
    profile_collectors: null,
    profile_params: null,
  };
  const anonymous: SessionInfo = {
    ...common,
    authenticated: false,
    ...ANONYMOUS_ACCESS,
    uid: null,
    user_context: { lang: anonymousLang },
    user_settings: {},
    name: '',
    username: '',
    partner_id: null,
    partner_display_name: '',
    partner_write_date: null,
    home_action_id: null,
    bundle_params: { lang: anonymousLang },
  };
  if (options.user === null) return anonymous;
  const user = await userSessionInfo(prisma, options.user);
  if (user.uid === undefined) return anonymous;
  return { ...anonymous, ...user, authenticated: true };
}
