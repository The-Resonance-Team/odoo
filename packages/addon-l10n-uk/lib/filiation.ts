import { UK_TAXES } from './bundle';
import { UkLoadError, unsupportedReload } from './errors';
import type { UkLoadCtx } from './types';

/**
 * Filiation (children_taxes) links. A missing child xmlid is the
 * SET/link branch of deref_values (chart_template.py:648-659): raise,
 * never drop. Existing pairs must equal the bundle exactly.
 */
export async function applyUkFiliation(
  ctx: UkLoadCtx,
  taxIdByXmlid: ReadonlyMap<string, bigint>,
): Promise<void> {
  await UK_TAXES.reduce(async (prior, tax) => {
    await prior;
    if (tax.childrenTaxXmlids.length === 0) return;
    const parentId = taxIdByXmlid.get(tax.xmlid);
    if (parentId === undefined) return; // branch resolve-only: no parent row here
    const childIds = tax.childrenTaxXmlids.map((childXmlid) => {
      const childId = taxIdByXmlid.get(childXmlid);
      if (childId === undefined) {
        throw new UkLoadError(
          'missing_children_tax_xmlid',
          `missing_children_tax_xmlid: ${tax.xmlid} -> ${childXmlid}`,
        );
      }
      return childId;
    });
    const stored = await ctx.tx.accountTaxFiliation.findMany({
      where: { parentTax: parentId },
      select: { childTax: true },
    });
    const storedSet = new Set(stored.map((s) => s.childTax.toString()));
    const wantedSet = new Set(childIds.map((c) => c.toString()));
    const equal =
      storedSet.size === wantedSet.size && [...wantedSet].every((c) => storedSet.has(c));
    if (equal) {
      ctx.existing.filiation += childIds.length;
      return;
    }
    if (stored.length > 0) {
      throw unsupportedReload(`tax ${tax.xmlid} filiation differs from bundle`);
    }
    await ctx.tx.accountTaxFiliation.createMany({
      data: childIds.map((childTax) => ({ parentTax: parentId, childTax })),
    });
    ctx.created.filiation += childIds.length;
  }, Promise.resolve());
}
