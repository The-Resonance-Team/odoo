/**
 * China (l10n_cn) chart/tax deployment loader — public entry.
 *
 * Rule citations refer to odoo-old @67611077d3ee:
 * - Creation order mirrors TEMPLATE_MODELS order plus delay() outcome
 *   (addons/account/models/chart_template.py:22-29): accounts, fiscal
 *   positions, groups, then taxes; filiation, alternatives and the
 *   tax-to-position links after the taxes exist; company many2ones last.
 * - Tax tags resolve by name and a missing NAME raises
 *   (_deref_account_tags chart_template.py:1337-1344; _get_tag_mapper
 *   :1287-1335, inactive included). Tags are created here directly from
 *   bundle names rather than via report expressions (divergence: same
 *   end rows (name, taxes, CN country); account.report rows are not
 *   loaded in this slice, and the CN report XML holds no tag records).
 * - Missing-reference branches are not collapsed: nested many2one
 *   missing warns and drops the field (deref_values :628-640); SET/link
 *   xmlid missing raises (:648-659); res.company many2one missing falls
 *   back (:632-634).
 * - Identity is the company xmlid account.{companyId}_{bareId}
 *   (company_xmlid :1267-1271; ref fallback :1273-1276) stored in
 *   ExternalIdentifier. _load_records partition (odoo/orm/models.py:
 *   4625+): absent => create; wrong model => error; dangling =>
 *   unlink + recreate. Reload rename/recreate (chart_template.py:
 *   405-427, :491-495) is NOT implemented: changed existing state
 *   throws unsupported_reload_state instead of silently adopting.
 * - One unbounded rate version per tax (ADR 0011); no dates or legal
 *   text are invented.
 */
import type { PrismaClient } from '@prisma/client';

import { resolveCnAccounts } from './accounts';
import { applyCnAlternatives } from './alternatives';
import { CN_ACCOUNTS } from './bundle';
import { applyCnCompanyDefaults } from './defaults';
import { CnLoadError, unsupportedReload } from './errors';
import { applyCnFiliation } from './filiation';
import { applyCnFiscalPositionTaxes, resolveCnFiscalPositions } from './fiscal-positions';
import { resolveCnTags, resolveCnTaxGroups } from './tags-groups';
import { resolveCnTaxes } from './taxes';
import {
  emptyCounts,
  type CnLoadRequest,
  type CnLoadResult,
  type CnLoadCtx,
  type Tx,
} from './types';

export { cnTaxAccountClosure } from './closure';
export type { CnLoadCounts, CnLoadRequest, CnLoadResult } from './types';

const TX_OPTIONS = { isolationLevel: 'ReadCommitted', timeout: 30_000 } as const;

export async function loadCnTaxes(
  prisma: PrismaClient,
  request: CnLoadRequest,
): Promise<CnLoadResult> {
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

async function loadInTx(tx: Tx, request: CnLoadRequest): Promise<CnLoadResult> {
  const warnings: string[] = [];
  const created = emptyCounts();
  const existing = emptyCounts();

  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'l10n-cn:' + request.companyId.toString()}))`;

  const company = await tx.company.findUnique({
    where: { id: request.companyId },
    select: { id: true, parentId: true },
  });
  if (!company) {
    throw new CnLoadError('company_not_found', `company ${request.companyId} was not found`);
  }
  const rootId = await rootCompanyId(tx, company.id, company.parentId, new Set([company.id]));
  const canCreate = request.companyId === rootId;
  const rootNs = rootId.toString();

  const cnCountry = await tx.country.findUnique({
    where: { code: 'CN' },
    select: { id: true },
  });
  if (!cnCountry) {
    throw new CnLoadError('missing_country', 'country CN (base.cn) was not found');
  }
  const cnId = cnCountry.id;

  const companyAccount = await tx.companyAccount.findUnique({
    where: { companyId: request.companyId },
  });
  if (!companyAccount) {
    throw new CnLoadError(
      'company_account_missing',
      `company account sidecar for company ${request.companyId} was not found`,
    );
  }
  if (
    companyAccount.accountFiscalCountryId !== null &&
    companyAccount.accountFiscalCountryId !== cnId
  ) {
    throw new CnLoadError(
      'fiscal_country_mismatch',
      'company fiscal country is already set to a non-CN country',
    );
  }

  const ctx: CnLoadCtx = {
    tx,
    rootId,
    rootNs,
    namespaces: [...new Set([request.companyId.toString(), rootNs])],
    canCreate,
    cnId,
    created,
    existing,
    warnings,
  };

  const tagIdByName = await resolveCnTags(ctx);
  const groupIdByXmlid = await resolveCnTaxGroups(ctx);
  const accountIdByXmlid = await resolveCnAccounts(ctx);
  const fpIdByXmlid = await resolveCnFiscalPositions(ctx);
  const accountTypeByXmlid = new Map(CN_ACCOUNTS.map((a) => [a.xmlid, a.accountType]));
  const taxIdByXmlid = await resolveCnTaxes(ctx, {
    groupIdByXmlid,
    accountIdByXmlid,
    accountTypeByXmlid,
    tagIdByName,
  });
  await applyCnFiliation(ctx, taxIdByXmlid);
  await applyCnAlternatives(ctx, taxIdByXmlid);
  await applyCnFiscalPositionTaxes(ctx, fpIdByXmlid, taxIdByXmlid);
  await applyCnCompanyDefaults(ctx, {
    companyId: request.companyId,
    current: companyAccount as unknown as Record<string, unknown>,
  });

  return { created, existing, warnings };
}
