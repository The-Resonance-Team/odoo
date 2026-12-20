import {
  HN_ACCOUNTS,
  HN_TAX_GROUPS,
  HN_TAXES,
  type HnAccountBundleRow,
  type HnTaxBundleRow,
  type HnTaxGroupBundleRow,
} from './bundle';
import { hnChartTemplateDefaults, type HnTemplateFieldValues } from './template-defaults';

/**
 * Parents-first closure of a set of account xmlids: each seed plus its
 * parent_id ancestors, in first-discovery order, missing xmlids skipped.
 */
function parentsFirstClosure(
  accounts: readonly HnAccountBundleRow[],
  seeds: readonly string[],
): readonly HnAccountBundleRow[] {
  const byXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
  const ordered: HnAccountBundleRow[] = [];
  const seen = new Set<string>();
  const visit = (xmlid: string): void => {
    if (seen.has(xmlid)) return;
    const row = byXmlid.get(xmlid);
    if (!row) return;
    seen.add(xmlid);
    if (row.parentXmlid) visit(row.parentXmlid);
    ordered.push(row);
  };
  for (const seed of seeds) visit(seed);
  return ordered;
}

/**
 * Parents-first closure of the accounts the HN taxes actually reference: every
 * non-empty repartition account_id plus its parent_id ancestors, computed from
 * the bundle (never hardcoded).
 */
export function hnTaxAccountClosure(
  accounts: readonly HnAccountBundleRow[] = HN_ACCOUNTS,
  taxes: readonly HnTaxBundleRow[] = HN_TAXES,
): readonly HnAccountBundleRow[] {
  const seeds = taxes.flatMap((tax) =>
    tax.repartitionLines.map((line) => line.accountXmlid).filter((x): x is string => x !== null),
  );
  return parentsFirstClosure(accounts, seeds);
}

function accountRefs(fields: HnTemplateFieldValues): readonly string[] {
  const out: string[] = [];
  for (const value of Object.values(fields)) {
    if (value.kind === 'ref' && value.model === 'account.account') out.push(value.xmlid);
  }
  return out;
}

/**
 * Parents-first closure of every account the HN chart template references:
 * the res.company defaults, the account.account overrides and the tax
 * repartition accounts. This is the account set a chart loader needs; it is
 * not a claim about which accounts Odoo instantiates (the template's utility
 * accounts are generated from code prefixes, not listed here).
 */
export function hnTemplateAccountClosure(
  accounts: readonly HnAccountBundleRow[] = HN_ACCOUNTS,
  taxes: readonly HnTaxBundleRow[] = HN_TAXES,
  taxGroups: readonly HnTaxGroupBundleRow[] = HN_TAX_GROUPS,
): readonly HnAccountBundleRow[] {
  const defaults = hnChartTemplateDefaults(accounts, taxes, taxGroups);
  const seeds = [
    ...accountRefs(defaults.company),
    ...Object.values(defaults.accounts).flatMap((fields) => accountRefs(fields)),
    ...taxes.flatMap((tax) =>
      tax.repartitionLines.map((line) => line.accountXmlid).filter((x): x is string => x !== null),
    ),
  ];
  return parentsFirstClosure(accounts, seeds);
}
