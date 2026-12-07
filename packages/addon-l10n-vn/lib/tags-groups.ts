import { VN_TAG_NAMES, VN_TAX_GROUPS, type VnTaxBundleRow } from './bundle';
import { unsupportedReload, VnLoadError } from './errors';
import { createIdentifier, jsonText, resolveXmlid, textEqual, textOf } from './resolve';
import type { VnLoadCtx } from './types';

/**
 * Tax tags are resolved by (name, applicability=taxes, country) with
 * inactive tags included, exactly like _get_tag_mapper
 * (chart_template.py:1287-1335). On a fresh root load this module creates
 * the tags in the same load (divergence from Odoo's report-expression
 * creation mechanism; same end rows). A missing name on a branch
 * (resolve-only) load raises, mirroring _deref_account_tags
 * (chart_template.py:1337-1344) — no ignore-missing path exists for VN.
 */
export async function resolveVnTags(ctx: VnLoadCtx): Promise<ReadonlyMap<string, bigint>> {
  const tagIdByName = new Map<string, bigint>();
  const rows = await ctx.tx.accountAccountTag.findMany({
    where: { applicability: 'taxes', countryId: ctx.vnId },
    select: { id: true, name: true },
  });
  const byName = new Map<string, bigint>();
  for (const row of rows) {
    const en = textOf(row.name).en_US;
    if (en !== undefined && !byName.has(en)) byName.set(en, row.id);
  }
  await VN_TAG_NAMES.reduce(async (prior, name) => {
    await prior;
    const found = byName.get(name);
    if (found !== undefined) {
      tagIdByName.set(name, found);
      ctx.existing.tags += 1;
      return;
    }
    if (!ctx.canCreate) {
      throw new VnLoadError('missing_tag_name', `missing_tag_name: ${name}`);
    }
    const row = await ctx.tx.accountAccountTag.create({
      data: {
        name: jsonText({ en_US: name }),
        applicability: 'taxes',
        countryId: ctx.vnId,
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
export async function resolveVnTaxGroups(ctx: VnLoadCtx): Promise<ReadonlyMap<string, bigint>> {
  const groupIdByXmlid = new Map<string, bigint>();
  await VN_TAX_GROUPS.reduce(async (prior, group) => {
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
        row.countryId !== ctx.vnId
      ) {
        throw unsupportedReload(`tax group ${group.xmlid} stored values differ from bundle`);
      }
      groupIdByXmlid.set(group.xmlid, row.id);
      ctx.existing.taxGroups += 1;
      return;
    }
    if (!ctx.canCreate) return;
    const twins = await ctx.tx.accountTaxGroup.findMany({
      where: { companyId: ctx.rootId, countryId: ctx.vnId },
      select: { name: true },
    });
    if (twins.some((t) => textOf(t.name).en_US === group.name.en_US)) {
      throw unsupportedReload(`tax group ${group.xmlid} matches an existing group without xmlid`);
    }
    const row = await ctx.tx.accountTaxGroup.create({
      data: { name: jsonText(group.name), companyId: ctx.rootId, countryId: ctx.vnId },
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
 */
export function expectedVnGroupId(
  tax: VnTaxBundleRow,
  groupIdByXmlid: ReadonlyMap<string, bigint>,
): bigint | null {
  if (tax.taxGroupXmlid) return groupIdByXmlid.get(tax.taxGroupXmlid) ?? null;
  const firstXmlid = VN_TAX_GROUPS[0]?.xmlid ?? '';
  return groupIdByXmlid.get(firstXmlid) ?? null;
}
