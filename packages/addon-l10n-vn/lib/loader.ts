/**
 * Vietnam (l10n_vn) chart/tax deployment loader — public entry.
 *
 * Rule citations refer to odoo-old @67611077d3ee:
 * - Creation order mirrors TEMPLATE_MODELS order plus delay() outcome
 *   (addons/account/models/chart_template.py:22, :602-760): groups, tags
 *   and accounts before taxes; taxes before filiation/repartition;
 *   company many2ones last. No user pre-creation of accounts, groups
 *   or tax tags — everything the taxes reference is created in the
 *   SAME load, as Odoo's chart load does.
 * - Tax tags resolve by name and a missing NAME raises
 *   (_deref_account_tags chart_template.py:1337-1344; _get_tag_mapper
 *   :1287-1335, inactive included). Tags are created here directly
 *   from bundle names rather than via report expressions (divergence:
 *   same end rows (name, taxes, VN country); account.report rows are
 *   not loaded in this slice).
 * - Missing-reference branches are not collapsed: nested many2one
 *   missing warns and drops the field (deref_values :628-640); SET/link
 *   xmlid missing raises (:648-659); res.company many2one missing
 *   falls back (:632-634; default taxes NULL per company.py:535).
 * - Identity is the company xmlid account.{companyId}_{bareId}
 *   (company_xmlid :1267-1271; ref fallback :1273-1276) stored in
 *   ExternalIdentifier. _load_records partition (odoo/orm/models.py:
 *   4625+): absent => create; wrong model => error; dangling =>
 *   unlink + recreate. Reload rename/recreate (chart_template.py:
 *   405-427, :491-495) is NOT implemented: changed existing state
 *   throws unsupported_reload_state instead of silently adopting.
 * - One unbounded rate version per tax (ADR 0011), except the VN 8% family,
 *   which carries the six documented Vietnam VAT reduction windows from
 *   lib/vat-reduction.ts (legal text in VAT-REDUCTION.md). VN 8% and 10%
 *   stay separate tax records as in Odoo.
 * - Company defaults mirror template_vn.py:15-46; deferred_* fields
 *   have no definition in the pinned tree and are skipped with a
 *   warning; tax active is never toggled (company.py:499-501);
 *   default tax types enforced (company.py:455-460).
 */
import type { PrismaClient } from '@prisma/client';

import { resolveVnAccounts } from './accounts';
import { VN_ACCOUNTS } from './bundle';
import { applyVnCompanyDefaults } from './defaults';
import { unsupportedReload, VnLoadError } from './errors';
import { applyVnFiliation } from './filiation';
import { resolveVnTags, resolveVnTaxGroups } from './tags-groups';
import { resolveVnTaxes } from './taxes';
import {
  emptyCounts,
  type Tx,
  type VnLoadCtx,
  type VnLoadRequest,
  type VnLoadResult,
} from './types';

export { vnTaxAccountClosure } from './closure';
export type { VnLoadCounts, VnLoadRequest, VnLoadResult } from './types';

const TX_OPTIONS = { isolationLevel: 'ReadCommitted', timeout: 30_000 } as const;

export async function loadVnTaxes(
  prisma: PrismaClient,
  request: VnLoadRequest,
): Promise<VnLoadResult> {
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

async function loadInTx(tx: Tx, request: VnLoadRequest): Promise<VnLoadResult> {
  const warnings: string[] = [];
  const created = emptyCounts();
  const existing = emptyCounts();

  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'l10n-vn:' + request.companyId.toString()}))`;

  const company = await tx.company.findUnique({
    where: { id: request.companyId },
    select: { id: true, parentId: true },
  });
  if (!company) {
    throw new VnLoadError('company_not_found', `company ${request.companyId} was not found`);
  }
  const rootId = await rootCompanyId(tx, company.id, company.parentId, new Set([company.id]));
  const canCreate = request.companyId === rootId;
  const rootNs = rootId.toString();

  const vnCountry = await tx.country.findUnique({
    where: { code: 'VN' },
    select: { id: true },
  });
  if (!vnCountry) {
    throw new VnLoadError('missing_country', 'country VN (base.vn) was not found');
  }
  const vnId = vnCountry.id;

  const companyAccount = await tx.companyAccount.findUnique({
    where: { companyId: request.companyId },
  });
  if (!companyAccount) {
    throw new VnLoadError(
      'company_account_missing',
      `company account sidecar for company ${request.companyId} was not found`,
    );
  }
  if (
    companyAccount.accountFiscalCountryId !== null &&
    companyAccount.accountFiscalCountryId !== vnId
  ) {
    throw new VnLoadError(
      'fiscal_country_mismatch',
      'company fiscal country is already set to a non-VN country',
    );
  }

  const ctx: VnLoadCtx = {
    tx,
    rootId,
    rootNs,
    namespaces: [...new Set([request.companyId.toString(), rootNs])],
    canCreate,
    vnId,
    created,
    existing,
    warnings,
  };

  const tagIdByName = await resolveVnTags(ctx);
  const groupIdByXmlid = await resolveVnTaxGroups(ctx);
  const accountIdByXmlid = await resolveVnAccounts(ctx);
  const accountTypeByXmlid = new Map(VN_ACCOUNTS.map((a) => [a.xmlid, a.accountType]));
  const taxIdByXmlid = await resolveVnTaxes(ctx, {
    groupIdByXmlid,
    accountIdByXmlid,
    accountTypeByXmlid,
    tagIdByName,
  });
  await applyVnFiliation(ctx, taxIdByXmlid);
  await applyVnCompanyDefaults(ctx, {
    companyId: request.companyId,
    current: companyAccount as unknown as Record<string, unknown>,
    taxIdByXmlid,
    accountIdByXmlid,
  });

  return { created, existing, warnings };
}
