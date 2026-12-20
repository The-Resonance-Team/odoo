import type { PrismaService } from '@odoo/pkg-db';

import { ANONYMOUS_ACCESS, accessFlagsOf } from '../session/session.access';

/**
 * res.currency.get_all_currencies() (res_currency.py): active currencies
 * keyed by id, the shape the webclient's currency plugin stores.
 */
export async function allCurrencies(prisma: PrismaService): Promise<Record<string, unknown>> {
  const rows = await prisma.client.currency.findMany({
    where: { active: true },
    select: { id: true, code: true, symbol: true, position: true, decimalPlaces: true },
  });
  return Object.fromEntries(
    rows.map((row) => [
      String(row.id),
      {
        name: row.code,
        symbol: row.symbol,
        position: row.position,
        digits: [69, row.decimalPlaces ?? 2],
      },
    ]),
  );
}

/**
 * res.lang.get_installed() (res_lang.py): (code, name) of every active
 * language, sorted by name.
 */
export async function installedLanguages(prisma: PrismaService): Promise<[string, string][]> {
  const rows = await prisma.client.language.findMany({
    where: { active: true },
    select: { code: true, name: true },
    orderBy: { name: 'asc' },
  });
  return rows.map((row) => [row.code, row.name]);
}

/**
 * ir.http.lazy_session_info() (ir_http.py): the session values the webclient
 * fetches after WEB_CLIENT_READY instead of carrying them in session_info.
 * The rewrite has no session_info keys for these beyond the read ones; the
 * copied client reads is_demo (developer-tools settings widget).
 */
export async function lazySessionInfo(
  prisma: PrismaService,
  sessionUserId?: bigint,
): Promise<Record<string, unknown>> {
  const [demoAddon, activeLanguages, access] = await Promise.all([
    prisma.client.addon.findFirst({ where: { demo: true }, select: { id: true } }),
    prisma.client.language.count({ where: { active: true } }),
    sessionUserId === undefined ? ANONYMOUS_ACCESS : accessFlagsOf(prisma, sessionUserId),
  ]);
  return {
    is_demo: demoAddon !== null,
    is_system: access.is_system,
    is_admin: access.is_admin,
    is_public: access.is_public,
    uid: sessionUserId === undefined ? null : Number(sessionUserId),
    multi_lang: activeLanguages > 1,
  };
}
