import { US_ACCOUNTS } from './bundle';
import { usTaxAccountClosure } from './closure';
import { unsupportedReload } from './errors';
import { createIdentifier, jsonText, resolveXmlid, textEqual } from './resolve';
import type { UsLoadCtx } from './types';

/**
 * Accounts: exactly the closure the taxes reference (parents first).
 * Identity is the company xmlid via ExternalIdentifier; a missing parent
 * is a nested many2one miss (warn + drop the field, deref_values
 * chart_template.py:628-640), never an invented account. The US template
 * has no account codes (code_digits '0'): codeStore stays null. Account
 * tag references are not created by this loader and warn.
 */
export async function resolveUsAccounts(ctx: UsLoadCtx): Promise<ReadonlyMap<string, bigint>> {
  const closure = usTaxAccountClosure();
  const accountRowByXmlid = new Map(US_ACCOUNTS.map((r) => [r.xmlid, r]));
  const accountIdByXmlid = new Map<string, bigint>();
  await closure.reduce(async (prior, account) => {
    await prior;
    const resolved = await resolveXmlid(ctx.tx, {
      bareXmlid: account.xmlid,
      expectedModel: 'account.account',
      namespaces: ctx.namespaces,
      fetchTarget: (id) => ctx.tx.accountAccount.findUnique({ where: { id } }),
    });
    let expectedParentId: bigint | null = null;
    if (account.parentXmlid) {
      expectedParentId = accountIdByXmlid.get(account.parentXmlid) ?? null;
      if (expectedParentId === null && !accountRowByXmlid.has(account.parentXmlid)) {
        ctx.warnings.push(`account_parent_unresolved:${account.xmlid}:${account.parentXmlid}`);
      }
    }
    if (account.depreciationModelXmlid) {
      ctx.warnings.push(
        `account_depreciation_model_skipped:${account.xmlid}:${account.depreciationModelXmlid}`,
      );
    }
    for (const tag of account.tagXmlids) {
      ctx.warnings.push(`account_tag_unresolved:${account.xmlid}:${tag}`);
    }
    if (resolved.kind === 'existing') {
      const row = await ctx.tx.accountAccount.findUniqueOrThrow({
        where: { id: resolved.id },
      });
      const equal =
        textEqual(row.name, account.name) &&
        row.accountType === account.accountType &&
        row.parentId === expectedParentId &&
        row.reconcile === account.reconcile &&
        row.nonTrade === account.nonTrade &&
        row.active === account.active;
      if (!equal) {
        throw unsupportedReload(`account ${account.xmlid} stored values differ from bundle`);
      }
      accountIdByXmlid.set(account.xmlid, row.id);
      ctx.existing.accounts += 1;
      const link = await ctx.tx.accountAccountCompany.findUnique({
        where: {
          accountAccountId_resCompanyId: {
            accountAccountId: row.id,
            resCompanyId: ctx.rootId,
          },
        },
      });
      if (!link) {
        await ctx.tx.accountAccountCompany.create({
          data: { accountAccountId: row.id, resCompanyId: ctx.rootId },
        });
      }
      return;
    }
    if (!ctx.canCreate) return;
    const twinRows = await ctx.tx.accountAccount.findMany({ select: { name: true } });
    if (twinRows.some((t) => textEqual(t.name, account.name))) {
      throw unsupportedReload(`account ${account.xmlid} matches an existing name without xmlid`);
    }
    const row = await ctx.tx.accountAccount.create({
      data: {
        name: jsonText(account.name),
        accountType: account.accountType,
        parentId: expectedParentId,
        reconcile: account.reconcile,
        nonTrade: account.nonTrade,
        active: account.active,
      },
      select: { id: true },
    });
    await ctx.tx.accountAccountCompany.create({
      data: { accountAccountId: row.id, resCompanyId: ctx.rootId },
    });
    await createIdentifier(
      ctx.tx,
      ctx.created,
      ctx.rootNs,
      account.xmlid,
      'account.account',
      row.id,
    );
    accountIdByXmlid.set(account.xmlid, row.id);
    ctx.created.accounts += 1;
  }, Promise.resolve());
  return accountIdByXmlid;
}
