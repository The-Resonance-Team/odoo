import { US_TAX_GROUPS, type UsTaxBundleRow } from './bundle';
import { unsupportedReload } from './errors';
import { createIdentifier, jsonText, resolveXmlid, textEqual, textOf } from './resolve';
import type { UsLoadCtx } from './types';

/**
 * Tax groups load before taxes (TEMPLATE_MODELS order). The US tax CSV has
 * no tag column, so no tax tags are involved. A descriptive twin without
 * an xmlid is unsupported_reload_state.
 */
export async function resolveUsTaxGroups(ctx: UsLoadCtx): Promise<ReadonlyMap<string, bigint>> {
  const groupIdByXmlid = new Map<string, bigint>();
  await US_TAX_GROUPS.reduce(async (prior, group) => {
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
        row.countryId !== ctx.usId
      ) {
        throw unsupportedReload(`tax group ${group.xmlid} stored values differ from bundle`);
      }
      groupIdByXmlid.set(group.xmlid, row.id);
      ctx.existing.taxGroups += 1;
      return;
    }
    if (!ctx.canCreate) return;
    const twins = await ctx.tx.accountTaxGroup.findMany({
      where: { companyId: ctx.rootId, countryId: ctx.usId },
      select: { name: true },
    });
    if (twins.some((t) => textOf(t.name).en_US === group.name.en_US)) {
      throw unsupportedReload(`tax group ${group.xmlid} matches an existing group without xmlid`);
    }
    const row = await ctx.tx.accountTaxGroup.create({
      data: { name: jsonText(group.name), companyId: ctx.rootId, countryId: ctx.usId },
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
 * mirroring _compute_tax_group_id (account_tax.py:289-301). Every US tax
 * has a CSV group.
 */
export function expectedUsGroupId(
  tax: UsTaxBundleRow,
  groupIdByXmlid: ReadonlyMap<string, bigint>,
): bigint | null {
  if (tax.taxGroupXmlid) return groupIdByXmlid.get(tax.taxGroupXmlid) ?? null;
  const firstXmlid = US_TAX_GROUPS[0]?.xmlid ?? '';
  return groupIdByXmlid.get(firstXmlid) ?? null;
}
