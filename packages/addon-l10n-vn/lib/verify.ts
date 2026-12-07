import type { VnTaxBundleRow } from './bundle';
import { unsupportedReload, VnLoadError } from './errors';
import { decEqual } from './resolve';
import type { VnLoadCtx } from './types';

/**
 * Existing-tax child verification for identical replay: exactly one
 * unbounded rate version (zero versions are repaired to one, ADR 0011
 * backfill semantics), and repartition lines equal to the bundle in
 * (sequence, id) order. Any drift is unsupported_reload_state — Odoo
 * reload would rename/recreate instead (chart_template.py:405-427),
 * which this slice explicitly does not do.
 */
export async function verifyExistingTaxChildren(
  ctx: VnLoadCtx,
  tax: VnTaxBundleRow,
  taxId: bigint,
  maps: {
    readonly tagIdByName: ReadonlyMap<string, bigint>;
    readonly accountIdByXmlid: ReadonlyMap<string, bigint>;
    readonly accountTypeByXmlid: ReadonlyMap<string, string>;
  },
): Promise<void> {
  const versions = await ctx.tx.accountTaxRateVersion.findMany({
    where: { taxId },
    orderBy: [{ id: 'asc' }],
  });
  if (versions.length === 0) {
    await ctx.tx.accountTaxRateVersion.create({
      data: {
        taxId,
        amountType: tax.amountType,
        amount: tax.amount ?? '0',
        effectiveFrom: null,
        effectiveTo: null,
      },
    });
    ctx.created.rateVersions += 1;
  } else {
    const v = versions[0]!;
    if (
      versions.length !== 1 ||
      v.amountType !== tax.amountType ||
      !decEqual(v.amount, tax.amount ?? '0') ||
      v.effectiveFrom !== null ||
      v.effectiveTo !== null
    ) {
      throw unsupportedReload(`tax ${tax.xmlid} rate versions differ from bundle`);
    }
    ctx.existing.rateVersions += 1;
  }

  const lines = await ctx.tx.accountTaxRepartitionLine.findMany({
    where: { taxId },
    orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
    include: { tags: { select: { accountAccountTagId: true } } },
  });
  // A tax with no template lines gets Odoo's four default lines
  // (account_tax.py:458-473): base/tax for invoice and refund, factor 100,
  // no tag, no account, use_in_tax_closing False.
  if (tax.repartitionLines.length === 0) {
    const equal =
      lines.length === 4 &&
      lines.every(
        (l, i) =>
          l.repartitionType === (i % 2 === 0 ? 'base' : 'tax') &&
          l.documentType === (i < 2 ? 'invoice' : 'refund') &&
          Number(l.factorPercent) === 100 &&
          l.useInTaxClosing === false &&
          l.accountId === null &&
          l.tags.length === 0,
      );
    if (!equal) {
      throw unsupportedReload(`tax ${tax.xmlid} default repartition lines differ from Odoo's`);
    }
    ctx.existing.repartitionLines += lines.length;
    return;
  }
  if (lines.length !== tax.repartitionLines.length) {
    throw unsupportedReload(`tax ${tax.xmlid} repartition line count differs from bundle`);
  }
  for (let i = 0; i < lines.length; i += 1) {
    const stored = lines[i]!;
    const bundle = tax.repartitionLines[i]!;
    const expectedAccount = bundle.accountXmlid
      ? (maps.accountIdByXmlid.get(bundle.accountXmlid) ?? null)
      : null;
    const expectedTags = bundle.tagNames.map((n) => {
      const id = maps.tagIdByName.get(n);
      if (id === undefined) throw new VnLoadError('missing_tag_name', `missing_tag_name: ${n}`);
      return id.toString();
    });
    const storedTags = stored.tags.map((t) => t.accountAccountTagId.toString()).sort();
    const equal =
      stored.repartitionType === bundle.repartitionType &&
      stored.documentType === bundle.documentType &&
      decEqual(stored.factorPercent, '100') &&
      stored.useInTaxClosing ===
        (bundle.repartitionType === 'tax' &&
          expectedAccount !== null &&
          bundle.accountXmlid !== null &&
          !['income', 'expense'].includes(
            (maps.accountTypeByXmlid.get(bundle.accountXmlid) ?? '').split('_')[0] ?? '',
          )) &&
      stored.accountId === expectedAccount &&
      JSON.stringify(storedTags) === JSON.stringify([...expectedTags].sort());
    if (!equal) {
      throw unsupportedReload(`tax ${tax.xmlid} repartition line ${i} differs from bundle`);
    }
  }
  ctx.existing.repartitionLines += lines.length;
}
