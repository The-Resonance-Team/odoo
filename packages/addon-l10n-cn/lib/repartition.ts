import type { CnRepartitionBundleRow, CnTaxBundleRow } from './bundle';
import { CnLoadError } from './errors';
import type { CnLoadCtx } from './types';

/**
 * account.account_type -> internal_group, as Odoo derives it
 * (account_account.py:720-722, :735-736: the first segment of
 * account_type; off_balance -> off).
 */
export function internalGroupOf(accountType: string): string {
  return accountType.split('_')[0] ?? '';
}

/**
 * `_compute_use_in_tax_closing` (account_tax.py:5255-5262): tax lines
 * whose account is not income/expense are used in the tax closing entry.
 * An explicit CSV value wins (the source sets False on the six
 * withholding lines of the three purchase W taxes). A missing account
 * makes the line unusable (Odoo: falsy account_id -> False).
 */
export function expectedUseInTaxClosing(
  line: CnRepartitionBundleRow,
  accountType: string | null,
): boolean {
  if (line.useInTaxClosing !== null) return line.useInTaxClosing;
  if (line.repartitionType !== 'tax' || accountType === null) return false;
  const group = internalGroupOf(accountType);
  return group !== 'income' && group !== 'expense';
}

/**
 * Repartition creation for a fresh tax. Defaults mirror Odoo: factor 100
 * when the CSV row has no value (account_tax.py:5220-5226), sequence 1
 * (:5240). A missing repartition account is a nested-CREATE many2one
 * miss: warn and drop the field, keep the line (deref_values,
 * chart_template.py:628-640). An unknown tag NAME raises
 * (_deref_account_tags, :1337-1344).
 */
export async function createRepartitionLines(
  ctx: CnLoadCtx,
  tax: CnTaxBundleRow,
  taxId: bigint,
  maps: {
    readonly tagIdByName: ReadonlyMap<string, bigint>;
    readonly accountIdByXmlid: ReadonlyMap<string, bigint>;
    readonly accountTypeByXmlid: ReadonlyMap<string, string>;
  },
): Promise<void> {
  // Odoo creates default repartition lines for a tax whose template has none
  // (_compute_invoice_repartition_line_ids, account_tax.py:458-473): base and
  // tax for invoice and refund, factor 100, no tag, no account. Group taxes
  // are exactly this case.
  if (tax.repartitionLines.length === 0) {
    await ctx.tx.accountTaxRepartitionLine.createMany({
      data: (['invoice', 'refund'] as const).flatMap((documentType) =>
        (['base', 'tax'] as const).map((repartitionType) => ({
          taxId,
          companyId: ctx.rootId,
          factorPercent: '100',
          repartitionType,
          documentType,
          sequence: 1,
          useInTaxClosing: false,
        })),
      ),
    });
    ctx.created.repartitionLines += 4;
    return;
  }
  await tax.repartitionLines.reduce(async (prior, line) => {
    await prior;
    let accountId: bigint | null = null;
    if (line.accountXmlid !== null) {
      accountId = maps.accountIdByXmlid.get(line.accountXmlid) ?? null;
      if (accountId === null) {
        ctx.warnings.push(`repartition_account_unresolved:${tax.xmlid}:${line.accountXmlid}`);
      }
    }
    const accountType =
      line.accountXmlid === null ? null : (maps.accountTypeByXmlid.get(line.accountXmlid) ?? null);
    const createdLine = await ctx.tx.accountTaxRepartitionLine.create({
      data: {
        taxId,
        companyId: ctx.rootId,
        factorPercent: line.factorPercent,
        repartitionType: line.repartitionType,
        documentType: line.documentType,
        sequence: 1,
        accountId,
        useInTaxClosing: expectedUseInTaxClosing(line, accountId === null ? null : accountType),
      },
      select: { id: true },
    });
    ctx.created.repartitionLines += 1;
    const tagIds = line.tagNames.map((name) => {
      const id = maps.tagIdByName.get(name);
      if (id === undefined) {
        throw new CnLoadError('missing_tag_name', `missing_tag_name: ${name}`);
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
