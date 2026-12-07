/**
 * United Kingdom (l10n_uk) chart/tax deployment loader — public entry.
 *
 * Rule citations refer to odoo-old @67611077d3ee:
 * - Creation order mirrors TEMPLATE_MODELS order plus delay() outcome
 *   (addons/account/models/chart_template.py:22-29): accounts, fiscal
 *   positions, groups, then taxes; country groups before the fiscal
 *   positions that reference them; filiation, alternatives and the
 *   tax-to-position links after the taxes exist; company many2ones last.
 * - Tax tags resolve by name and a missing NAME raises
 *   (_deref_account_tags chart_template.py:1337-1344; _get_tag_mapper
 *   :1287-1335, inactive included). Tags are created here directly from
 *   bundle names rather than via report expressions (divergence: same
 *   end rows (name, taxes, UK country); account.report rows are not
 *   loaded in this slice).
 * - Missing-reference branches are not collapsed: nested many2one
 *   missing warns and drops the field (deref_values :628-640); SET/link
 *   xmlid missing raises (:648-659).
 * - Identity is the company xmlid account.{companyId}_{bareId}
 *   (company_xmlid :1267-1271; ref fallback :1273-1276) stored in
 *   ExternalIdentifier. Reload rename/recreate (chart_template.py:
 *   405-427, :491-495) is NOT implemented: changed existing state
 *   throws unsupported_reload_state instead of silently adopting.
 * - One unbounded rate version per tax (ADR 0011); no dates or legal
 *   text are invented. The Northern Ireland post-load activation
 *   (template_uk.py:40-55) is implemented for its country branch only
 *   (the state branch needs a state field this schema does not have).
 */
import type { PrismaClient } from '@prisma/client';

import { resolveUkAccounts } from './accounts';
import { applyUkAlternatives } from './alternatives';
import { UK_ACCOUNTS } from './bundle';
import { resolveUkCountryGroups } from './country-groups';
import { applyUkCompanyDefaults } from './defaults';
import { UkLoadError, unsupportedReload } from './errors';
import { applyUkFiliation } from './filiation';
import { applyUkFiscalPositionTaxes, resolveUkFiscalPositions } from './fiscal-positions';
import { applyNorthernIrelandActivation, isNorthernIrelandCompany } from './northern-ireland';
import { resolveUkTags, resolveUkTaxGroups } from './tags-groups';
import { resolveUkTaxes } from './taxes';
import {
  emptyCounts,
  type Tx,
  type UkLoadCtx,
  type UkLoadRequest,
  type UkLoadResult,
} from './types';

export { ukTaxAccountClosure } from './closure';
export type { UkLoadCounts, UkLoadRequest, UkLoadResult } from './types';

const TX_OPTIONS = { isolationLevel: 'ReadCommitted', timeout: 30_000 } as const;

export async function loadUkTaxes(
  prisma: PrismaClient,
  request: UkLoadRequest,
): Promise<UkLoadResult> {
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

async function loadInTx(tx: Tx, request: UkLoadRequest): Promise<UkLoadResult> {
  const warnings: string[] = [];
  const created = emptyCounts();
  const existing = emptyCounts();

  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'l10n-uk:' + request.companyId.toString()}))`;

  const company = await tx.company.findUnique({
    where: { id: request.companyId },
    select: { id: true, parentId: true },
  });
  if (!company) {
    throw new UkLoadError('company_not_found', `company ${request.companyId} was not found`);
  }
  const rootId = await rootCompanyId(tx, company.id, company.parentId, new Set([company.id]));
  const canCreate = request.companyId === rootId;
  const rootNs = rootId.toString();

  const ukCountry = await tx.country.findUnique({
    // res.country code for the United Kingdom is GB (xmlid base.uk).
    where: { code: 'GB' },
    select: { id: true },
  });
  if (!ukCountry) {
    throw new UkLoadError('missing_country', 'country GB (base.uk) was not found');
  }
  const ukId = ukCountry.id;

  const companyAccount = await tx.companyAccount.findUnique({
    where: { companyId: request.companyId },
  });
  if (!companyAccount) {
    throw new UkLoadError(
      'company_account_missing',
      `company account sidecar for company ${request.companyId} was not found`,
    );
  }
  if (
    companyAccount.accountFiscalCountryId !== null &&
    companyAccount.accountFiscalCountryId !== ukId
  ) {
    throw new UkLoadError(
      'fiscal_country_mismatch',
      'company fiscal country is already set to a non-UK country',
    );
  }

  const niActivation = await isNorthernIrelandCompany(tx, request.companyId);
  const ctx: UkLoadCtx = {
    tx,
    rootId,
    rootNs,
    namespaces: [...new Set([request.companyId.toString(), rootNs])],
    canCreate,
    ukId,
    niActivation,
    created,
    existing,
    warnings,
  };

  const tagIdByName = await resolveUkTags(ctx);
  const groupIdByXmlid = await resolveUkTaxGroups(ctx);
  const accountIdByXmlid = await resolveUkAccounts(ctx);
  const countryGroupIdByXmlid = await resolveUkCountryGroups(ctx);
  const fpIdByXmlid = await resolveUkFiscalPositions(ctx, countryGroupIdByXmlid);
  const accountTypeByXmlid = new Map(UK_ACCOUNTS.map((a) => [a.xmlid, a.accountType]));
  const taxIdByXmlid = await resolveUkTaxes(ctx, {
    groupIdByXmlid,
    accountIdByXmlid,
    accountTypeByXmlid,
    tagIdByName,
  });
  await applyUkFiliation(ctx, taxIdByXmlid);
  await applyUkAlternatives(ctx, taxIdByXmlid);
  await applyUkFiscalPositionTaxes(ctx, fpIdByXmlid, taxIdByXmlid);
  if (niActivation) {
    await applyNorthernIrelandActivation(tx, taxIdByXmlid, fpIdByXmlid);
  }
  await applyUkCompanyDefaults(ctx, {
    companyId: request.companyId,
    current: companyAccount as unknown as Record<string, unknown>,
    taxIdByXmlid,
  });

  return { created, existing, warnings };
}
