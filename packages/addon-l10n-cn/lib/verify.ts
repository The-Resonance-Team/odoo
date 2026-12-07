import type { CnTaxBundleRow } from './bundle';
import { CnLoadError, unsupportedReload } from './errors';
import { expectedUseInTaxClosing } from './repartition';
import { decEqual } from './resolve';
import type { CnLoadCtx } from './types';

/**
 * Existing-tax child verification for identical replay: exactly one
 * unbounded rate version (zero versions are repaired to one, ADR 0011
 * backfill semantics), and repartition lines equal to the bundle in
 * (sequence, id) order including factor_percent, use_in_tax_closing,
 * account and tags. Any drift is unsupported_reload_state — Odoo reload
 * would rename/recreate instead (chart_template.py:405-427), which this
 * slice explicitly does not do.
 */
export async function verifyExistingTaxChildren(
  ctx: CnLoadCtx,
  tax: CnTaxBundleRow,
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
    const shape = lines.map((l) => [
      l.repartitionType,
      l.documentType,
      l.factorPercent,
      l.useInTaxClosing,
      l.accountId,
      l.tags.length,
    ]);
    const expectedShape = (['invoice', 'refund'] as const).flatMap((documentType) =>
      (['base', 'tax'] as const).map((repartitionType) => [
        repartitionType,
        documentType,
        String(100),
        false,
        null,
        0,
      ]),
    );
    const equal =
      lines.length === 4 &&
      shape.every((row, i) => {
        const exp = expectedShape[i]!;
        return (
          row[0] === exp[0] &&
          row[1] === exp[1] &&
          decEqual(row[2], '100') &&
          row[3] === exp[3] &&
          row[4] === exp[4] &&
          row[5] === exp[5]
        );
      });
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
    const accountType =
      bundle.accountXmlid === null
        ? null
        : (maps.accountTypeByXmlid.get(bundle.accountXmlid) ?? null);
    const expectedTags = bundle.tagNames.map((n) => {
      const id = maps.tagIdByName.get(n);
      if (id === undefined) throw new CnLoadError('missing_tag_name', `missing_tag_name: ${n}`);
      return id.toString();
    });
    const storedTags = stored.tags.map((t) => t.accountAccountTagId.toString()).sort();
    const equal =
      stored.repartitionType === bundle.repartitionType &&
      stored.documentType === bundle.documentType &&
      decEqual(stored.factorPercent, bundle.factorPercent) &&
      stored.useInTaxClosing ===
        expectedUseInTaxClosing(bundle, expectedAccount === null ? null : accountType) &&
      stored.accountId === expectedAccount &&
      JSON.stringify(storedTags) === JSON.stringify([...expectedTags].sort());
    if (!equal) {
      throw unsupportedReload(`tax ${tax.xmlid} repartition line ${i} differs from bundle`);
    }
  }
  ctx.existing.repartitionLines += lines.length;
}
