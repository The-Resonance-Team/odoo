import { VN_TAXES } from './bundle';
import { unsupportedReload, VnLoadError } from './errors';
import { utcDay, vnRateVersionsForTax } from './vat-reduction';
import { createRepartitionLines } from './repartition';
import { createIdentifier, decEqual, jsonText, resolveXmlid, textEqual, textOf } from './resolve';
import { expectedVnGroupId } from './tags-groups';
import type { VnLoadCtx } from './types';
import { verifyExistingTaxChildren } from './verify';

/**
 * Taxes load after groups and accounts (TEMPLATE_MODELS order plus the
 * delay() outcome). Identity is the company xmlid; a descriptive twin
 * without one is unsupported_reload_state (never silent adoption).
 * Group taxes get amount 0.0 (account_tax.py:117 default); sequence
 * defaults to 1 (:115). Rate versions (ADR 0011): one unbounded version
 * for every tax except the 8% family, which carries the six dated Vietnam
 * VAT reduction windows in lib/vat-reduction.ts (legal text in
 * VAT-REDUCTION.md). VN 8% and 10% stay separate tax records as in Odoo.
 */
export async function resolveVnTaxes(
  ctx: VnLoadCtx,
  maps: {
    readonly groupIdByXmlid: ReadonlyMap<string, bigint>;
    readonly accountIdByXmlid: ReadonlyMap<string, bigint>;
    readonly accountTypeByXmlid: ReadonlyMap<string, string>;
    readonly tagIdByName: ReadonlyMap<string, bigint>;
  },
): Promise<ReadonlyMap<string, bigint>> {
  const taxIdByXmlid = new Map<string, bigint>();
  await VN_TAXES.reduce(async (prior, tax) => {
    await prior;
    const resolved = await resolveXmlid(ctx.tx, {
      bareXmlid: tax.xmlid,
      expectedModel: 'account.tax',
      namespaces: ctx.namespaces,
      fetchTarget: (id) => ctx.tx.accountTax.findUnique({ where: { id } }),
    });
    const amountText = tax.amount ?? '0';
    if (resolved.kind === 'existing') {
      const row = await ctx.tx.accountTax.findUniqueOrThrow({ where: { id: resolved.id } });
      const equal =
        textEqual(row.name, tax.name) &&
        textEqual(row.description, tax.description) &&
        textEqual(row.invoiceLabel, tax.invoiceLabel) &&
        decEqual(row.amount, amountText) &&
        row.amountType === tax.amountType &&
        row.typeTaxUse === tax.typeTaxUse &&
        row.companyId === ctx.rootId &&
        row.countryId === ctx.vnId &&
        row.sequence === 1 &&
        (row.includeBaseAmount ?? false) === tax.includeBaseAmount &&
        row.taxGroupId === expectedVnGroupId(tax, maps.groupIdByXmlid);
      if (!equal) throw unsupportedReload(`tax ${tax.xmlid} stored values differ from bundle`);
      taxIdByXmlid.set(tax.xmlid, row.id);
      ctx.existing.taxes += 1;
      await verifyExistingTaxChildren(ctx, tax, row.id, maps);
      return;
    }
    if (!ctx.canCreate) return;
    const groupId = expectedVnGroupId(tax, maps.groupIdByXmlid);
    if (groupId === null) {
      throw unsupportedReload(`tax ${tax.xmlid} has no resolvable tax group`);
    }
    const twins = await ctx.tx.accountTax.findMany({
      where: { companyId: ctx.rootId, countryId: ctx.vnId, typeTaxUse: tax.typeTaxUse },
      select: { name: true },
    });
    if (twins.some((t) => textOf(t.name).en_US === tax.name.en_US)) {
      throw unsupportedReload(`tax ${tax.xmlid} matches an existing tax without xmlid`);
    }
    const row = await ctx.tx.accountTax.create({
      data: {
        name: jsonText(tax.name),
        ...(tax.description ? { description: jsonText(tax.description) } : {}),
        ...(tax.invoiceLabel ? { invoiceLabel: jsonText(tax.invoiceLabel) } : {}),
        amount: amountText,
        amountType: tax.amountType,
        typeTaxUse: tax.typeTaxUse,
        sequence: 1,
        companyId: ctx.rootId,
        countryId: ctx.vnId,
        taxGroupId: groupId,
        includeBaseAmount: tax.includeBaseAmount,
        active: true,
      },
      select: { id: true },
    });
    await createIdentifier(ctx.tx, ctx.created, ctx.rootNs, tax.xmlid, 'account.tax', row.id);
    taxIdByXmlid.set(tax.xmlid, row.id);
    ctx.created.taxes += 1;
    const versions = vnRateVersionsForTax(tax);
    await ctx.tx.accountTaxRateVersion.createMany({
      data: versions.map((version) => ({
        taxId: row.id,
        amountType: version.amountType,
        amount: version.amount,
        effectiveFrom: version.effectiveFrom === null ? null : utcDay(version.effectiveFrom),
        effectiveTo: version.effectiveTo === null ? null : utcDay(version.effectiveTo),
      })),
    });
    ctx.created.rateVersions += versions.length;
    await createRepartitionLines(ctx, tax, row.id, maps);
  }, Promise.resolve());
  return taxIdByXmlid;
}

export function assertVnDefaultTaxTypes(
  sale: { readonly typeTaxUse: string } | null,
  purchase: { readonly typeTaxUse: string } | null,
): void {
  // @api.constrains at company.py:455-460.
  if (sale !== null && sale.typeTaxUse !== 'sale') {
    throw new VnLoadError(
      'default_tax_type_mismatch',
      'default sale tax must have type_tax_use sale',
    );
  }
  if (purchase !== null && purchase.typeTaxUse !== 'purchase') {
    throw new VnLoadError(
      'default_tax_type_mismatch',
      'default purchase tax must have type_tax_use purchase',
    );
  }
}
