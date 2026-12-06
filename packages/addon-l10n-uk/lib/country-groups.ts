import { UK_COUNTRY_GROUPS } from './bundle';
import { UkLoadError, unsupportedReload } from './errors';
import { createIdentifier, jsonText, resolveXmlid, textEqual } from './resolve';
import type { UkLoadCtx } from './types';

/**
 * Country groups from l10n_uk country_group.xml (res.country.group):
 * code, translated name and the country members. Identity is the company
 * xmlid; members must equal the bundle exactly. A country code missing
 * from res.country raises (the Odoo ref would fail the load).
 */
export async function resolveUkCountryGroups(ctx: UkLoadCtx): Promise<ReadonlyMap<string, bigint>> {
  const groupIdByXmlid = new Map<string, bigint>();
  await UK_COUNTRY_GROUPS.reduce(async (prior, group) => {
    await prior;
    const countryIds = await Promise.all(
      group.countryCodes.map(async (code) => {
        const country = await ctx.tx.country.findUnique({
          where: { code },
          select: { id: true },
        });
        if (!country) {
          throw new UkLoadError('missing_country', `country ${code} was not found`);
        }
        return country.id;
      }),
    );
    const resolved = await resolveXmlid(ctx.tx, {
      bareXmlid: group.xmlid,
      expectedModel: 'res.country.group',
      namespaces: ctx.namespaces,
      fetchTarget: (id) => ctx.tx.countryGroup.findUnique({ where: { id } }),
    });
    if (resolved.kind === 'existing') {
      const row = await ctx.tx.countryGroup.findUniqueOrThrow({ where: { id: resolved.id } });
      const members = await ctx.tx.countryGroupMember.findMany({
        where: { groupId: row.id },
        select: { countryId: true },
      });
      const stored = new Set(members.map((m) => m.countryId.toString()));
      const wanted = new Set(countryIds.map((id) => id.toString()));
      const equal =
        textEqual(row.name, group.name) &&
        row.code === group.code &&
        stored.size === wanted.size &&
        [...wanted].every((id) => stored.has(id));
      if (!equal) {
        throw unsupportedReload(`country group ${group.xmlid} stored values differ from bundle`);
      }
      groupIdByXmlid.set(group.xmlid, row.id);
      ctx.existing.countryGroups += 1;
      return;
    }
    if (!ctx.canCreate) return;
    const twin = await ctx.tx.countryGroup.findUnique({ where: { code: group.code } });
    if (twin) {
      throw unsupportedReload(
        `country group ${group.xmlid} matches an existing code without xmlid`,
      );
    }
    const row = await ctx.tx.countryGroup.create({
      data: { name: jsonText(group.name), code: group.code },
      select: { id: true },
    });
    await ctx.tx.countryGroupMember.createMany({
      data: countryIds.map((countryId) => ({ countryId, groupId: row.id })),
    });
    await createIdentifier(
      ctx.tx,
      ctx.created,
      ctx.rootNs,
      group.xmlid,
      'res.country.group',
      row.id,
    );
    groupIdByXmlid.set(group.xmlid, row.id);
    ctx.created.countryGroups += 1;
  }, Promise.resolve());
  return groupIdByXmlid;
}

/**
 * Resolve a fiscal-position `country_group_id` reference. Groups created
 * by this loader come from the bundle map; account base data (europe_vat)
 * is looked up by its code and a missing row warns instead of inventing
 * one (nested many2one miss, chart_template.py:628-640).
 */
export async function resolveCountryGroupId(
  ctx: UkLoadCtx,
  xmlid: string,
  bundleGroupIdByXmlid: ReadonlyMap<string, bigint>,
): Promise<bigint | null> {
  // The CSV may carry a fully-qualified xmlid (l10n_uk.country_group_ukxi);
  // bundle rows are keyed by the bare record id.
  const bare = xmlid.includes('.') ? xmlid.slice(xmlid.indexOf('.') + 1) : xmlid;
  const fromBundle = bundleGroupIdByXmlid.get(bare) ?? bundleGroupIdByXmlid.get(xmlid);
  if (fromBundle !== undefined) return fromBundle;
  if (xmlid === 'account.europe_vat') {
    const row = await ctx.tx.countryGroup.findUnique({ where: { code: 'EU-VAT' } });
    if (row) return row.id;
    ctx.warnings.push(`fiscal_position_country_group_unresolved:${xmlid}`);
    return null;
  }
  throw new UkLoadError('missing_country_group_xmlid', `missing_country_group_xmlid: ${xmlid}`);
}
