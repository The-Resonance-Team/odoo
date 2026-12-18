import type { PrismaService } from '@odoo/pkg-db';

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
