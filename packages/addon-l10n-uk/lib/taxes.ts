import { UK_TAXES } from './bundle';
import { unsupportedReload } from './errors';
import { NI_TAX_XMLIDS } from './northern-ireland';
import { createRepartitionLines } from './repartition';
import { createIdentifier, decEqual, jsonText, resolveXmlid, textEqual, textOf } from './resolve';
import { expectedUkGroupId } from './tags-groups';
import type { UkLoadCtx } from './types';
import { verifyExistingTaxChildren } from './verify';

/**
 * Taxes load after groups, country groups, accounts and fiscal positions
 * (TEMPLATE_MODELS order plus the delay() outcome). Identity is the
 * company xmlid; a descriptive twin without one is
 * unsupported_reload_state. `sequence`, `active` and `tax_scope` come from
 * the CSV (three NI taxes are created inactive); exactly one unbounded
 * rate version per fresh tax (ADR 0011).
 */
export async function resolveUkTaxes(
  ctx: UkLoadCtx,
  maps: {
    readonly groupIdByXmlid: ReadonlyMap<string, bigint>;
    readonly accountIdByXmlid: ReadonlyMap<string, bigint>;
    readonly accountTypeByXmlid: ReadonlyMap<string, string>;
    readonly tagIdByName: ReadonlyMap<string, bigint>;
  },
): Promise<ReadonlyMap<string, bigint>> {
  const taxIdByXmlid = new Map<string, bigint>();
  await UK_TAXES.reduce(async (prior, tax) => {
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
        row.taxScope === tax.taxScope &&
        row.sequence === tax.sequence &&
        // NI items are forced active by the post-load hook, so either
        // state is accepted here; the hook runs after this check.
        ((ctx.niActivation && NI_TAX_XMLIDS.has(tax.xmlid)) ||
          (row.active ?? true) === tax.active) &&
        row.companyId === ctx.rootId &&
        row.countryId === ctx.ukId &&
        (row.includeBaseAmount ?? false) === tax.includeBaseAmount &&
        row.taxGroupId === expectedUkGroupId(tax, maps.groupIdByXmlid);
      if (!equal) throw unsupportedReload(`tax ${tax.xmlid} stored values differ from bundle`);
      taxIdByXmlid.set(tax.xmlid, row.id);
      ctx.existing.taxes += 1;
      await verifyExistingTaxChildren(ctx, tax, row.id, maps);
      return;
    }
    if (!ctx.canCreate) return;
    const groupId = expectedUkGroupId(tax, maps.groupIdByXmlid);
    if (groupId === null) {
      throw unsupportedReload(`tax ${tax.xmlid} has no resolvable tax group`);
    }
    const twins = await ctx.tx.accountTax.findMany({
      where: { companyId: ctx.rootId, countryId: ctx.ukId, typeTaxUse: tax.typeTaxUse },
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
        taxScope: tax.taxScope,
        sequence: tax.sequence,
        active: tax.active,
        companyId: ctx.rootId,
        countryId: ctx.ukId,
        taxGroupId: groupId,
        includeBaseAmount: tax.includeBaseAmount,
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
