import type { VnTaxBundleRow } from './bundle';
import { VnLoadError } from './errors';
import type { VnLoadCtx } from './types';

/**
 * Repartition creation for a fresh tax. Defaults mirror Odoo: factor
 * 100 (account_tax.py:5220-5226), sequence 1 (:5240). A missing
 * repartition account is a nested-CREATE many2one miss: warn and drop
 * the field, keep the line (deref_values, chart_template.py:628-640).
 * An unknown tag NAME raises (_deref_account_tags, :1337-1344).
 */
export async function createRepartitionLines(
  ctx: VnLoadCtx,
  tax: VnTaxBundleRow,
  taxId: bigint,
  maps: {
    readonly tagIdByName: ReadonlyMap<string, bigint>;
    readonly accountIdByXmlid: ReadonlyMap<string, bigint>;
  },
): Promise<void> {
  await tax.repartitionLines.reduce(async (prior, line) => {
    await prior;
    let accountId: bigint | null = null;
    if (line.accountXmlid !== null) {
      accountId = maps.accountIdByXmlid.get(line.accountXmlid) ?? null;
      if (accountId === null) {
        ctx.warnings.push(`repartition_account_unresolved:${tax.xmlid}:${line.accountXmlid}`);
      }
    }
    const createdLine = await ctx.tx.accountTaxRepartitionLine.create({
      data: {
        taxId,
        companyId: ctx.rootId,
        factorPercent: '100',
        repartitionType: line.repartitionType,
        documentType: line.documentType,
        sequence: 1,
        accountId,
      },
      select: { id: true },
    });
    ctx.created.repartitionLines += 1;
    const tagIds = line.tagNames.map((name) => {
      const id = maps.tagIdByName.get(name);
      if (id === undefined) {
        throw new VnLoadError('missing_tag_name', `missing_tag_name: ${name}`);
      }
      return id;
    });
    if (tagIds.length > 0) {
      await ctx.tx.accountTaxRepartitionLineTag.createMany({
        data: tagIds.map((accountAccountTagId) => ({
          accountTaxRepartitionLineId: createdLine.id,
          accountAccountTagId,
        })),
      });
    }
  }, Promise.resolve());
}
