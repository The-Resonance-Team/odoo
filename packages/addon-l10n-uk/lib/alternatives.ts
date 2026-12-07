import { UK_TAXES } from './bundle';
import { UkLoadError, unsupportedReload } from './errors';
import type { UkLoadCtx } from './types';

/**
 * Tax alternatives (`original_tax_ids`): account_tax_alternatives with
 * dest_tax_id = the replacement tax (the CSV row) and src_tax_id = each
 * listed domestic tax (account_tax.py:85-95). The chart loader links the
 * listed xmlids to the row's tax (chart_template.py:428-448). Existing
 * rows must equal the bundle exactly.
 */
export async function applyUkAlternatives(
  ctx: UkLoadCtx,
  taxIdByXmlid: ReadonlyMap<string, bigint>,
): Promise<void> {
  await UK_TAXES.reduce(async (prior, tax) => {
    await prior;
    if (tax.originalTaxXmlids.length === 0) return;
    const destId = taxIdByXmlid.get(tax.xmlid);
    if (destId === undefined) return; // branch resolve-only: no row here
    const srcIds = tax.originalTaxXmlids.map((srcXmlid) => {
      const srcId = taxIdByXmlid.get(srcXmlid);
      if (srcId === undefined) {
        throw new UkLoadError(
          'missing_original_tax_xmlid',
          `missing_original_tax_xmlid: ${tax.xmlid} -> ${srcXmlid}`,
        );
      }
      return srcId;
    });
    const stored = await ctx.tx.accountTaxAlternative.findMany({
      where: { destTaxId: destId },
      select: { srcTaxId: true },
    });
    const storedSet = new Set(stored.map((s) => s.srcTaxId.toString()));
    const wantedSet = new Set(srcIds.map((s) => s.toString()));
    const equal =
      storedSet.size === wantedSet.size && [...wantedSet].every((s) => storedSet.has(s));
    if (equal) {
      ctx.existing.alternatives += srcIds.length;
      return;
    }
    if (stored.length > 0) {
      throw unsupportedReload(`tax ${tax.xmlid} alternatives differ from bundle`);
    }
    await ctx.tx.accountTaxAlternative.createMany({
      data: srcIds.map((srcTaxId) => ({ srcTaxId, destTaxId: destId })),
    });
    ctx.created.alternatives += srcIds.length;
  }, Promise.resolve());
}
