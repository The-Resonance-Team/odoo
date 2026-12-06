/**
 * United States (l10n_us_account) chart/tax deployment loader — public entry.
 *
 * Rule citations refer to odoo-old @67611077d3ee:
 * - Creation order mirrors TEMPLATE_MODELS order plus delay() outcome
 *   (addons/account/models/chart_template.py:22-29): accounts, fiscal
 *   positions, groups, then taxes; the tax-to-position links after the
 *   taxes exist; company many2ones last.
 * - The US tax CSV has no tag column, so no tax tags are created or
 *   resolved. account.report rows are not loaded in this slice.
 * - Missing-reference branches are not collapsed: nested many2one
 *   missing warns and drops the field (deref_values :628-640); SET/link
 *   xmlid missing raises (:648-659).
 * - Identity is the company xmlid account.{companyId}_{bareId}
 *   (company_xmlid :1267-1271; ref fallback :1273-1276) stored in
 *   ExternalIdentifier. Reload rename/recreate (chart_template.py:
 *   405-427, :491-495) is NOT implemented: changed existing state
 *   throws unsupported_reload_state instead of silently adopting.
 * - One unbounded rate version per tax (ADR 0011); no dates or legal
 *   text are invented. The state-dependent default tax selection is NOT
 *   implemented (no company state in the schema).
 */
import type { PrismaClient } from '@prisma/client';

import { resolveUsAccounts } from './accounts';
import { US_ACCOUNTS } from './bundle';
import { applyUsCompanyDefaults } from './defaults';
import { UsLoadError, unsupportedReload } from './errors';
import { applyUsFiscalPositionTaxes, resolveUsFiscalPositions } from './fiscal-positions';
import { resolveUsTaxGroups } from './tax-groups';
import { resolveUsTaxes } from './taxes';
import {
  emptyCounts,
  type Tx,
  type UsLoadCtx,
  type UsLoadRequest,
  type UsLoadResult,
} from './types';

export { usTaxAccountClosure } from './closure';
export type { UsLoadCounts, UsLoadRequest, UsLoadResult } from './types';

const TX_OPTIONS = { isolationLevel: 'ReadCommitted', timeout: 30_000 } as const;

export async function loadUsTaxes(
  prisma: PrismaClient,
  request: UsLoadRequest,
): Promise<UsLoadResult> {
  return prisma.$transaction(async (tx) => loadInTx(tx, request), TX_OPTIONS);
}

async function rootCompanyId(
  tx: Tx,
  companyId: bigint,
  parentId: bigint | null,
  seen: ReadonlySet<bigint>,
): Promise<bigint> {
  if (parentId === null) return companyId;
  if (seen.has(parentId)) throw unsupportedReload('company parent chain cycle');
  const parent = await tx.company.findUnique({
    where: { id: parentId },
    select: { parentId: true },
  });
  if (!parent) throw unsupportedReload(`company parent ${parentId} was not found`);
  return rootCompanyId(tx, parentId, parent.parentId, new Set([...seen, parentId]));
}

async function loadInTx(tx: Tx, request: UsLoadRequest): Promise<UsLoadResult> {
  const warnings: string[] = [];
  const created = emptyCounts();
  const existing = emptyCounts();

  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'l10n-us:' + request.companyId.toString()}))`;

  const company = await tx.company.findUnique({
    where: { id: request.companyId },
    select: { id: true, parentId: true },
  });
  if (!company) {
    throw new UsLoadError('company_not_found', `company ${request.companyId} was not found`);
  }
  const rootId = await rootCompanyId(tx, company.id, company.parentId, new Set([company.id]));
  const canCreate = request.companyId === rootId;
  const rootNs = rootId.toString();

  const usCountry = await tx.country.findUnique({
    where: { code: 'US' },
    select: { id: true },
  });
  if (!usCountry) {
    throw new UsLoadError('missing_country', 'country US (base.us) was not found');
  }
  const usId = usCountry.id;

  const companyAccount = await tx.companyAccount.findUnique({
    where: { companyId: request.companyId },
  });
  if (!companyAccount) {
    throw new UsLoadError(
      'company_account_missing',
      `company account sidecar for company ${request.companyId} was not found`,
    );
  }
  if (
    companyAccount.accountFiscalCountryId !== null &&
    companyAccount.accountFiscalCountryId !== usId
  ) {
    throw new UsLoadError(
      'fiscal_country_mismatch',
      'company fiscal country is already set to a non-US country',
    );
  }

  const ctx: UsLoadCtx = {
    tx,
    rootId,
    rootNs,
    namespaces: [...new Set([request.companyId.toString(), rootNs])],
    canCreate,
    usId,
    created,
    existing,
    warnings,
  };

  const groupIdByXmlid = await resolveUsTaxGroups(ctx);
  const accountIdByXmlid = await resolveUsAccounts(ctx);
  const fpIdByXmlid = await resolveUsFiscalPositions(ctx);
  const accountTypeByXmlid = new Map(US_ACCOUNTS.map((a) => [a.xmlid, a.accountType]));
  const taxIdByXmlid = await resolveUsTaxes(ctx, {
    groupIdByXmlid,
    accountIdByXmlid,
    accountTypeByXmlid,
    tagIdByName: new Map(),
  });
  await applyUsFiscalPositionTaxes(ctx, fpIdByXmlid, taxIdByXmlid);
  await applyUsCompanyDefaults(ctx, {
    companyId: request.companyId,
    current: companyAccount as unknown as Record<string, unknown>,
  });

  return { created, existing, warnings };
}
