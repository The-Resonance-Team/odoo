import { RS_ACCOUNTS, RS_TAXES, type RsAccountBundleRow, type RsTaxBundleRow } from './bundle';

/**
 * Account code width normalization of chart loading
 * (odoo-old/addons/account/models/chart_template.py:548-553 and :462):
 * an active account code is left-justified and zero-padded on the right to
 * code_digits, i.e. '204' -> '2040' with the RS code_digits '4'
 * (template_rs.py:12). Inactive accounts keep their raw code.
 */
export function normalizeRsAccountCode(
  code: string,
  options: { readonly codeDigits?: number; readonly active?: boolean } = {},
): string {
  const codeDigits = options.codeDigits ?? 4;
  const active = options.active ?? true;
  return active ? code.padEnd(codeDigits, '0') : code;
}

export function rsAccountByXmlid(xmlid: string): RsAccountBundleRow | null {
  return RS_ACCOUNTS.find((row) => row.xmlid === xmlid) ?? null;
}

/**
 * Parents-first closure of the given account xmlids: each root plus its
 * parent_id ancestors, deduplicated. The RS account CSV declares no
 * parent_id, so with the shipped bundle the order is the root order; the
 * parent walk is kept because it is the chart loader's semantics
 * (chart_template.py:628-640) and a caller may supply rows that do have
 * parents. Unknown xmlids are skipped, like a missing parent in the loader.
 */
export function rsAccountClosure(
  roots: readonly string[],
  accounts: readonly RsAccountBundleRow[] = RS_ACCOUNTS,
): readonly RsAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
  const ordered: RsAccountBundleRow[] = [];
  const seen = new Set<string>();
  const visit = (xmlid: string): void => {
    if (seen.has(xmlid)) return;
    const row = byXmlid.get(xmlid);
    if (!row) return;
    seen.add(xmlid);
    if (row.parentXmlid) visit(row.parentXmlid);
    ordered.push(row);
  };
  for (const root of roots) visit(root);
  return ordered;
}

/**
 * Parents-first closure of the accounts the RS taxes reference on their
 * repartition lines, computed from the bundle (never hardcoded).
 */
export function rsTaxAccountClosure(
  accounts: readonly RsAccountBundleRow[] = RS_ACCOUNTS,
  taxes: readonly RsTaxBundleRow[] = RS_TAXES,
): readonly RsAccountBundleRow[] {
  const roots = taxes.flatMap((tax) =>
    tax.repartitionLines.flatMap((line) => (line.accountXmlid ? [line.accountXmlid] : [])),
  );
  return rsAccountClosure([...new Set(roots)], accounts);
}
