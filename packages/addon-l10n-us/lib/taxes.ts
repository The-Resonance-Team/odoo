import { US_TAXES } from './bundle';
import { unsupportedReload } from './errors';
import { createRepartitionLines } from './repartition';
import { createIdentifier, decEqual, jsonText, resolveXmlid, textEqual, textOf } from './resolve';
import { expectedUsGroupId } from './tax-groups';
import type { UsLoadCtx } from './types';
import { verifyExistingTaxChildren } from './verify';

/**
 * Taxes load after groups, accounts and fiscal positions (TEMPLATE_MODELS
 * order). Identity is the company xmlid; a descriptive twin without one is
 * unsupported_reload_state. The CSV has no sequence/active/tax_scope
 * columns, so the Odoo defaults apply (sequence 1, active true, no scope);
 * exactly one unbounded rate version per fresh tax (ADR 0011).
 */
export async function resolveUsTaxes(
  ctx: UsLoadCtx,
  maps: {
    readonly groupIdByXmlid: ReadonlyMap<string, bigint>;
    readonly accountIdByXmlid: ReadonlyMap<string, bigint>;
    readonly accountTypeByXmlid: ReadonlyMap<string, string>;
    readonly tagIdByName: ReadonlyMap<string, bigint>;
  },
): Promise<ReadonlyMap<string, bigint>> {
  const taxIdByXmlid = new Map<string, bigint>();
  await US_TAXES.reduce(async (prior, tax) => {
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
        row.sequence === 1 &&
        row.companyId === ctx.rootId &&
        row.countryId === ctx.usId &&
        (row.includeBaseAmount ?? false) === tax.includeBaseAmount &&
        row.taxGroupId === expectedUsGroupId(tax, maps.groupIdByXmlid);
      if (!equal) throw unsupportedReload(`tax ${tax.xmlid} stored values differ from bundle`);
      taxIdByXmlid.set(tax.xmlid, row.id);
      ctx.existing.taxes += 1;
      await verifyExistingTaxChildren(ctx, tax, row.id, maps);
      return;
    }
    if (!ctx.canCreate) return;
    const groupId = expectedUsGroupId(tax, maps.groupIdByXmlid);
    if (groupId === null) {
      throw unsupportedReload(`tax ${tax.xmlid} has no resolvable tax group`);
    }
    const twins = await ctx.tx.accountTax.findMany({
      where: { companyId: ctx.rootId, countryId: ctx.usId, typeTaxUse: tax.typeTaxUse },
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
        countryId: ctx.usId,
        taxGroupId: groupId,
        includeBaseAmount: tax.includeBaseAmount,
        active: true,
      },
      select: { id: true },
    });
    await createIdentifier(ctx.tx, ctx.created, ctx.rootNs, tax.xmlid, 'account.tax', row.id);
    taxIdByXmlid.set(tax.xmlid, row.id);
    ctx.created.taxes += 1;
    await ctx.tx.accountTaxRateVersion.create({
      data: {
        taxId: row.id,
        amountType: tax.amountType,
        amount: amountText,
        effectiveFrom: null,
        effectiveTo: null,
      },
    });
    ctx.created.rateVersions += 1;
    await createRepartitionLines(ctx, tax, row.id, maps);
  }, Promise.resolve());
  return taxIdByXmlid;
}
