import { MZ_ACCOUNTS, MZ_TAXES, type MzAccountBundleRow, type MzTaxBundleRow } from './bundle';
import { MzDataError } from './errors';

/**
 * Odoo normalizes every active account code to the template code_digits width,
 * left-aligned and zero-filled: f'{code:<0{code_digits}}'
 * (addons/account/models/chart_template.py:462 and :553). l10n_mz sets
 * code_digits '7' (l10n_mz/models/template_mz.py:9-13), so '211' becomes
 * '2110000'. Inactive accounts are typically parents and keep their short
 * code to avoid code collisions (chart_template.py:461-462 comment).
 */
export function mzAccountCode(code: string, active = true, codeDigits = '7'): string {
  return active ? code.padEnd(Number(codeDigits), '0') : code;
}

/**
 * Parent chain of one account, nearest parent first, ending at the root group.
 * account.account.parent_id is a plain many2one (addons/account/models/
 * account_account.py) and the l10n_mz CSV rows reference each other by xmlid
 * (data/template/account.account-mz.csv parent_id column); a parent missing
 * from the bundle is a data error, never silently dropped.
 */
export function mzAccountAncestors(
  xmlid: string,
  accounts: readonly MzAccountBundleRow[] = MZ_ACCOUNTS,
): readonly string[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
  if (!byXmlid.has(xmlid)) {
    throw new MzDataError('unknown_account_xmlid', `unknown_account_xmlid: ${xmlid}`);
  }
  const chain: string[] = [];
  const seen = new Set<string>([xmlid]);
  let current = byXmlid.get(xmlid)?.parentXmlid ?? null;
  while (current) {
    if (seen.has(current)) {
      throw new MzDataError('unknown_account_xmlid', `account parent cycle at ${current}`);
    }
    seen.add(current);
    const row = byXmlid.get(current);
    if (!row) {
      throw new MzDataError('unknown_account_xmlid', `unknown_account_xmlid: ${current}`);
    }
    chain.push(current);
    current = row.parentXmlid;
  }
  return chain;
}

/**
 * Parents-first rows of the accounts the MZ taxes reference: every non-empty
 * repartition account_id plus its parent_id ancestors, computed from the
 * bundle (never hardcoded). The order matters to a loader because a child
 * account's parent_id must exist first; Odoo's chart template creates
 * account.account rows before account.tax rows
 * (addons/account/models/chart_template.py:_load).
 */
export function mzTaxAccountClosure(
  accounts: readonly MzAccountBundleRow[] = MZ_ACCOUNTS,
  taxes: readonly MzTaxBundleRow[] = MZ_TAXES,
): readonly MzAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
  const ordered: MzAccountBundleRow[] = [];
  const seen = new Set<string>();
  const visit = (xmlid: string): void => {
    if (seen.has(xmlid)) return;
    const row = byXmlid.get(xmlid);
    if (!row) return;
    seen.add(xmlid);
    if (row.parentXmlid) visit(row.parentXmlid);
    ordered.push(row);
  };
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid) visit(line.accountXmlid);
    }
  }
  return ordered;
}
