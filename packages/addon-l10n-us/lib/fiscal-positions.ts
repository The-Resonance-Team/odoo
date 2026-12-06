import { US_FISCAL_POSITIONS, US_TAXES } from './bundle';
import { UsLoadError, unsupportedReload } from './errors';
import { createIdentifier, jsonText, resolveXmlid, textEqual } from './resolve';
import type { UsLoadCtx } from './types';

/**
 * Fiscal positions load before taxes (TEMPLATE_MODELS order). Identity is
 * the company xmlid; a descriptive twin without one is
 * unsupported_reload_state. `sequence` is nullable (the CSV has no
 * column); the Domestic position carries country US, Foreign Trade none.
 */
export async function resolveUsFiscalPositions(
  ctx: UsLoadCtx,
): Promise<ReadonlyMap<string, bigint>> {
  const fpIdByXmlid = new Map<string, bigint>();
  await US_FISCAL_POSITIONS.reduce(async (prior, fp) => {
    await prior;
    let countryId: bigint | null = null;
    if (fp.countryCode !== null) {
      const country = await ctx.tx.country.findUnique({
        where: { code: fp.countryCode },
        select: { id: true },
      });
      if (!country) {
        throw new UsLoadError('missing_country', `country ${fp.countryCode} was not found`);
      }
      countryId = country.id;
    }
    const resolved = await resolveXmlid(ctx.tx, {
      bareXmlid: fp.xmlid,
      expectedModel: 'account.fiscal.position',
      namespaces: ctx.namespaces,
      fetchTarget: (id) => ctx.tx.accountFiscalPosition.findUnique({ where: { id } }),
    });
    if (resolved.kind === 'existing') {
      const row = await ctx.tx.accountFiscalPosition.findUniqueOrThrow({
        where: { id: resolved.id },
      });
      const equal =
        textEqual(row.name, fp.name) &&
        row.sequence === fp.sequence &&
        row.autoApply === fp.autoApply &&
        row.vatRequired === fp.vatRequired &&
        row.active === fp.active &&
        row.countryId === countryId &&
        row.companyId === ctx.rootId;
      if (!equal) {
        throw unsupportedReload(`fiscal position ${fp.xmlid} stored values differ from bundle`);
      }
      fpIdByXmlid.set(fp.xmlid, row.id);
      ctx.existing.fiscalPositions += 1;
      return;
    }
    if (!ctx.canCreate) return;
    const twins = await ctx.tx.accountFiscalPosition.findMany({
      where: { companyId: ctx.rootId },
      select: { name: true },
    });
    if (twins.some((t) => textEqual(t.name, fp.name))) {
      throw unsupportedReload(
        `fiscal position ${fp.xmlid} matches an existing position without xmlid`,
      );
    }
    const row = await ctx.tx.accountFiscalPosition.create({
      data: {
        name: jsonText(fp.name),
        sequence: fp.sequence,
        autoApply: fp.autoApply,
        vatRequired: fp.vatRequired,
        active: fp.active,
        countryId,
        companyId: ctx.rootId,
      },
      select: { id: true },
    });
    await createIdentifier(
      ctx.tx,
      ctx.created,
      ctx.rootNs,
      fp.xmlid,
      'account.fiscal.position',
      row.id,
    );
    fpIdByXmlid.set(fp.xmlid, row.id);
    ctx.created.fiscalPositions += 1;
  }, Promise.resolve());
  return fpIdByXmlid;
}

/**
 * Tax-to-fiscal-position links (account_fiscal_position_account_tax_rel),
 * the `fiscal_position_ids` column of the tax CSV. Existing links must
 * equal the bundle exactly; a partial or different set is
 * unsupported_reload_state.
 */
export async function applyUsFiscalPositionTaxes(
  ctx: UsLoadCtx,
  fpIdByXmlid: ReadonlyMap<string, bigint>,
  taxIdByXmlid: ReadonlyMap<string, bigint>,
): Promise<void> {
  const expected = new Map<string, Set<string>>();
  for (const tax of US_TAXES) {
    for (const fpXmlid of tax.fiscalPositionXmlids) {
      if (!expected.has(fpXmlid)) expected.set(fpXmlid, new Set());
      expected.get(fpXmlid)!.add(tax.xmlid);
    }
  }
  await US_FISCAL_POSITIONS.reduce(async (prior, fp) => {
    await prior;
    const fpId = fpIdByXmlid.get(fp.xmlid);
    if (fpId === undefined) return; // branch resolve-only: no position row here
    const wantedTaxXmlids = expected.get(fp.xmlid) ?? new Set<string>();
    const wantedTaxIds = [...wantedTaxXmlids].map((taxXmlid) => {
      const taxId = taxIdByXmlid.get(taxXmlid);
      if (taxId === undefined) {
        throw new UsLoadError(
          'unsupported_reload_state',
          `unsupported_reload_state: ${fp.xmlid} -> ${taxXmlid}`,
        );
      }
      return taxId;
    });
    const stored = await ctx.tx.accountFiscalPositionTax.findMany({
      where: { accountFiscalPositionId: fpId },
      select: { accountTaxId: true },
    });
    const storedSet = new Set(stored.map((s) => s.accountTaxId.toString()));
    const wantedSet = new Set(wantedTaxIds.map((id) => id.toString()));
    const equal =
      storedSet.size === wantedSet.size && [...wantedSet].every((id) => storedSet.has(id));
    if (equal) {
      ctx.existing.fiscalPositionTaxes += wantedTaxIds.length;
      return;
    }
    if (stored.length > 0) {
      throw unsupportedReload(`fiscal position ${fp.xmlid} tax links differ from bundle`);
    }
    if (wantedTaxIds.length > 0) {
      await ctx.tx.accountFiscalPositionTax.createMany({
        data: wantedTaxIds.map((accountTaxId) => ({
          accountFiscalPositionId: fpId,
          accountTaxId,
        })),
      });
    }
    ctx.created.fiscalPositionTaxes += wantedTaxIds.length;
  }, Promise.resolve());
}
