import { PrismaService } from '@odoo/pkg-db';

import type { CurrencyInfo, SessionCompany, SessionUser, UserCompanies } from './session.types';

/** Odoo's `user_companies`, or undefined for a user without an internal company set. */
export async function userCompaniesOf(
  prisma: PrismaService,
  user: SessionUser,
): Promise<UserCompanies | undefined> {
  const memberships = await prisma.client.userCompany.findMany({
    where: { userId: user.id, company: { active: true } },
    select: { companyId: true },
  });
  const userCompanyIds = new Set<bigint>([
    user.defaultCompanyId,
    ...memberships.map((row) => row.companyId),
  ]);
  // Every company, like browse(): ancestors and the default company may be archived.
  const companies = await prisma.client.company.findMany({
    select: {
      id: true,
      name: true,
      sequence: true,
      parentId: true,
      currencyId: true,
      children: { select: { id: true } },
    },
  });
  const byId = new Map(companies.map((company) => [company.id, company]));

  // ir.http.sudo(): parent_ids of the user's companies, then the full hierarchy.
  const ancestorIds = new Set<bigint>();
  for (const id of userCompanyIds) {
    let parentId = byId.get(id)?.parentId ?? null;
    while (parentId !== null && !ancestorIds.has(parentId)) {
      ancestorIds.add(parentId);
      parentId = byId.get(parentId)?.parentId ?? null;
    }
  }
  const hierarchy = new Set<bigint>([...userCompanyIds, ...ancestorIds]);
  const entry = (id: bigint): SessionCompany | undefined => {
    const company = byId.get(id);
    if (company === undefined) return undefined;
    return {
      id: Number(company.id),
      name: company.name,
      sequence: company.sequence,
      child_ids: company.children
        .map((child) => child.id)
        .filter((child) => hierarchy.has(child))
        .map(Number),
      parent_id: company.parentId === null ? null : Number(company.parentId),
      currency_id: Number(company.currencyId),
    };
  };
  const allowed: Record<string, SessionCompany> = {};
  for (const id of userCompanyIds) {
    const company = entry(id);
    if (company !== undefined) allowed[String(company.id)] = company;
  }
  const disallowed: Record<string, Omit<SessionCompany, 'currency_id'>> = {};
  for (const id of ancestorIds) {
    if (userCompanyIds.has(id)) continue;
    const ancestor = entry(id);
    if (ancestor === undefined) continue;
    const { currency_id: _currency, ...company } = ancestor;
    disallowed[String(company.id)] = company;
  }
  return {
    current_company: Number(user.defaultCompanyId),
    allowed_companies: allowed,
    disallowed_ancestor_companies: disallowed,
  };
}

/** res.currency.get_all_currencies(): active currencies keyed by id. */
export async function currenciesOf(prisma: PrismaService): Promise<Record<string, CurrencyInfo>> {
  const rows = await prisma.client.currency.findMany({
    where: { active: true },
    // Odoo's res.currency.name is a translated field; this schema stores it
    // as Currency.fullName (the code is the fallback when it is empty).
    select: {
      id: true,
      code: true,
      fullName: true,
      symbol: true,
      position: true,
      decimalPlaces: true,
    },
  });
  return Object.fromEntries(
    rows.map((row) => [
      String(row.id),
      {
        name: row.fullName ?? row.code,
        symbol: row.symbol,
        position: row.position,
        digits: [69, row.decimalPlaces ?? 2] as const,
      },
    ]),
  );
}
