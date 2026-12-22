import { LB_ACCOUNTS, type LbAccountBundleRow } from './bundle';
import { LbLocalizationError } from './errors';
import { LB_TEMPLATE_CODE_DIGITS } from './template-defaults';

const accountByXmlid = new Map(LB_ACCOUNTS.map((row) => [row.xmlid, row]));
const accountByCode = new Map(LB_ACCOUNTS.map((row) => [row.code, row]));

/**
 * An account of account.account-lb.csv by its Odoo xmlid, or null.
 * Source: l10n_lb_account/data/template/account.account-lb.csv lines 2-586.
 */
export function lbAccountByXmlid(xmlid: string): LbAccountBundleRow | null {
  return accountByXmlid.get(xmlid) ?? null;
}

/**
 * An account by its template code, or null. The code_digits of the chart
 * ('6', template_lb.py:10-14) makes every code unique in the shipped template.
 * Source: l10n_lb_account/data/template/account.account-lb.csv lines 2-586.
 */
export function lbAccountByCode(code: string): LbAccountBundleRow | null {
  return accountByCode.get(code) ?? null;
}

/**
 * The direct children of an account or group: the rows whose parent_id is the
 * given xmlid (the account.account parent_id hierarchy of the CSV).
 * Source: l10n_lb_account/data/template/account.account-lb.csv lines 2-586.
 */
export function lbAccountChildren(xmlid: string): readonly LbAccountBundleRow[] {
  return LB_ACCOUNTS.filter((row) => row.parentXmlid === xmlid);
}

/**
 * The parent chain of an account, nearest parent first and excluding the
 * account itself. The chart loader resolves a parent before its children, so
 * the chain is finite; a cycle (impossible in the shipped bundle) throws
 * instead of looping.
 * Source: l10n_lb_account/data/template/account.account-lb.csv lines 2-586.
 */
export function lbAccountAncestors(xmlid: string): readonly LbAccountBundleRow[] {
  const row = accountByXmlid.get(xmlid);
  if (!row) throw new LbLocalizationError('unknown_account_xmlid', `unknown account ${xmlid}`);
  const chain: LbAccountBundleRow[] = [];
  const seen = new Set<string>([xmlid]);
  let parentXmlid = row.parentXmlid;
  while (parentXmlid !== null) {
    if (seen.has(parentXmlid)) {
      throw new LbLocalizationError(
        'account_parent_cycle',
        `account parent cycle through ${parentXmlid}`,
      );
    }
    seen.add(parentXmlid);
    const parent = accountByXmlid.get(parentXmlid);
    if (!parent) break;
    chain.push(parent);
    parentXmlid = parent.parentXmlid;
  }
  return chain;
}

/**
 * The code normalization the chart loader applies to template accounts
 * (account/models/chart_template.py:462 and :548-553): an active account's code
 * is left-aligned and zero-filled to code_digits width, an inactive account
 * keeps its code. l10n_lb_account sets code_digits to '6'
 * (l10n_lb_account/models/template_lb.py:10-14), and the loader only normalizes
 * accounts that already exist, never the template rows themselves.
 */
export function normalizeLbAccountCode(
  code: string,
  active: boolean,
  codeDigits: number = Number(LB_TEMPLATE_CODE_DIGITS),
): string {
  return active ? code.padEnd(codeDigits, '0') : code;
}
