import { CN_TAG_NAMES, CN_TAX_GROUPS, type CnTaxBundleRow } from './bundle';
import { CnLoadError, unsupportedReload } from './errors';
import { createIdentifier, jsonText, resolveXmlid, textEqual, textOf } from './resolve';
import type { CnLoadCtx } from './types';

/**
 * Tax tags are resolved by (name, applicability=taxes, country) with
 * inactive tags included, exactly like _get_tag_mapper
 * (chart_template.py:1287-1335). On a fresh root load this module creates
 * the tags in the same load (divergence from Odoo's report-expression
 * creation mechanism; same end rows). A missing name on a branch
 * (resolve-only) load raises, mirroring _deref_account_tags
 * (chart_template.py:1337-1344) — no ignore-missing path exists for CN.
 */
export async function resolveCnTags(ctx: CnLoadCtx): Promise<ReadonlyMap<string, bigint>> {
  const tagIdByName = new Map<string, bigint>();
  const rows = await ctx.tx.accountAccountTag.findMany({
    where: { applicability: 'taxes', countryId: ctx.cnId },
    select: { id: true, name: true },
  });
  const byName = new Map<string, bigint>();
  for (const row of rows) {
    const en = textOf(row.name).en_US;
    if (en !== undefined && !byName.has(en)) byName.set(en, row.id);
  }
  await CN_TAG_NAMES.reduce(async (prior, name) => {
    await prior;
    const found = byName.get(name);
    if (found !== undefined) {
      tagIdByName.set(name, found);
      ctx.existing.tags += 1;
      return;
    }
    if (!ctx.canCreate) {
      throw new CnLoadError('missing_tag_name', `missing_tag_name: ${name}`);
    }
    const row = await ctx.tx.accountAccountTag.create({
      data: {
        name: jsonText({ en_US: name }),
        applicability: 'taxes',
        countryId: ctx.cnId,
        active: true,
      },
      select: { id: true },
    });
    tagIdByName.set(name, row.id);
    ctx.created.tags += 1;
  }, Promise.resolve());
  return tagIdByName;
}

/** Tax groups load before taxes (TEMPLATE_MODELS order). */
export async function resolveCnTaxGroups(ctx: CnLoadCtx): Promise<ReadonlyMap<string, bigint>> {
  const groupIdByXmlid = new Map<string, bigint>();
  await CN_TAX_GROUPS.reduce(async (prior, group) => {
    await prior;
    const resolved = await resolveXmlid(ctx.tx, {
      bareXmlid: group.xmlid,
      expectedModel: 'account.tax.group',
      namespaces: ctx.namespaces,
      fetchTarget: (id) => ctx.tx.accountTaxGroup.findUnique({ where: { id } }),
    });
    if (resolved.kind === 'existing') {
      const row = await ctx.tx.accountTaxGroup.findUniqueOrThrow({
        where: { id: resolved.id },
      });
      if (
        !textEqual(row.name, group.name) ||
        row.companyId !== ctx.rootId ||
        row.countryId !== ctx.cnId
      ) {
        throw unsupportedReload(`tax group ${group.xmlid} stored values differ from bundle`);
      }
      groupIdByXmlid.set(group.xmlid, row.id);
      ctx.existing.taxGroups += 1;
      return;
    }
    if (!ctx.canCreate) return;
    const twins = await ctx.tx.accountTaxGroup.findMany({
      where: { companyId: ctx.rootId, countryId: ctx.cnId },
      select: { name: true },
    });
    if (twins.some((t) => textOf(t.name).en_US === group.name.en_US)) {
      throw unsupportedReload(`tax group ${group.xmlid} matches an existing group without xmlid`);
    }
    const row = await ctx.tx.accountTaxGroup.create({
      data: { name: jsonText(group.name), companyId: ctx.rootId, countryId: ctx.cnId },
      select: { id: true },
    });
    await createIdentifier(
      ctx.tx,
      ctx.created,
      ctx.rootNs,
      group.xmlid,
      'account.tax.group',
      row.id,
    );
    groupIdByXmlid.set(group.xmlid, row.id);
    ctx.created.taxGroups += 1;
  }, Promise.resolve());
  return groupIdByXmlid;
}

/**
 * Expected group for a tax: its CSV group, else the first bundle group —
 * mirroring _compute_tax_group_id (account_tax.py:289-301), which assigns
 * the first group for (country, company) when the CSV group is empty.
 * CN_TAX_GROUPS is in CSV order and the search is limit=1 by id.
 */
export function expectedCnGroupId(
  tax: CnTaxBundleRow,
  groupIdByXmlid: ReadonlyMap<string, bigint>,
): bigint | null {
  if (tax.taxGroupXmlid) return groupIdByXmlid.get(tax.taxGroupXmlid) ?? null;
  const firstXmlid = CN_TAX_GROUPS[0]?.xmlid ?? '';
  return groupIdByXmlid.get(firstXmlid) ?? null;
}
