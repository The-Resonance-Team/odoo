import type { Prisma } from '@prisma/client';

import { CN_ACCOUNTS } from './bundle';
import { cnTaxAccountClosure } from './closure';
import { unsupportedReload } from './errors';
import { createIdentifier, jsonText, resolveXmlid, textEqual } from './resolve';
import type { CnLoadCtx } from './types';

/**
 * Accounts: exactly the closure the taxes reference (parents first).
 * Identity is the company xmlid via ExternalIdentifier; a missing parent
 * in the bundle is a nested many2one miss (warn + drop the field,
 * deref_values chart_template.py:628-640), never an invented account.
 * codeStore is keyed by root company id (company-dependent code).
 * `depreciation_model_id` and `non_trade` are carried for auditability; a
 * closure row referencing a depreciation model warns instead of creating
 * one (the model is outside this slice).
 */
export async function resolveCnAccounts(ctx: CnLoadCtx): Promise<ReadonlyMap<string, bigint>> {
  const closure = cnTaxAccountClosure();
  const accountRowByXmlid = new Map(CN_ACCOUNTS.map((r) => [r.xmlid, r]));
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
    if (resolved.kind === 'existing') {
      const row = await ctx.tx.accountAccount.findUniqueOrThrow({
        where: { id: resolved.id },
      });
      const store = (row.codeStore ?? {}) as Record<string, unknown>;
      const equal =
        textEqual(row.name, account.name) &&
        row.accountType === account.accountType &&
        row.parentId === expectedParentId &&
        row.reconcile === account.reconcile &&
        row.nonTrade === account.nonTrade &&
        row.active === account.active &&
        store[ctx.rootNs] === account.code;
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
    const twinRows = await ctx.tx.accountAccount.findMany({
      select: { codeStore: true },
    });
    const hasTwin = twinRows.some(
      (t) =>
        t.codeStore !== null &&
        ((t.codeStore ?? {}) as Record<string, unknown>)[ctx.rootNs] === account.code,
    );
    if (hasTwin) {
      throw unsupportedReload(`account ${account.xmlid} matches an existing code without xmlid`);
    }
    const row = await ctx.tx.accountAccount.create({
      data: {
        name: jsonText(account.name),
        accountType: account.accountType,
        codeStore: { [ctx.rootNs]: account.code } as Prisma.InputJsonValue,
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
