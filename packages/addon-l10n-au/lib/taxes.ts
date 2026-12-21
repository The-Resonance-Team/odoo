import { AU_ACCOUNTS, AU_TAXES, type AuAccountBundleRow, type AuTaxBundleRow } from './bundle';

/**
 * The account rows a tax repartition line references, unique and in chart
 * bundle order.
 *
 * Source: l10n_au/data/template/account.tax-au.csv
 * (repartition_line_ids/account_id). The chart loader resolves these refs
 * before taxes are written (addons/account/models/chart_template.py,
 * _load_records), so a loader only needs this closure, not the whole chart.
 */
export function auTaxAccountClosure(
  taxes: readonly AuTaxBundleRow[] = AU_TAXES,
  accounts: readonly AuAccountBundleRow[] = AU_ACCOUNTS,
): readonly AuAccountBundleRow[] {
  const referenced = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid) referenced.add(line.accountXmlid);
    }
  }
  return accounts.filter((account) => referenced.has(account.xmlid));
}

/** Taxes whose CSV `fiscal_position_ids` column links them to a position. */
export function auTaxesForFiscalPosition(
  fiscalPositionXmlid: string,
  taxes: readonly AuTaxBundleRow[] = AU_TAXES,
): readonly AuTaxBundleRow[] {
  return taxes.filter((tax) => tax.fiscalPositionXmlids.includes(fiscalPositionXmlid));
}

/** One `original_tax_ids` entry: `taxXmlid` replaces `originalTaxXmlid`. */
export interface AuTaxAlternativeLink {
  readonly taxXmlid: string;
  readonly originalTaxXmlid: string;
}

/**
 * The tax-alternative graph of the CSV `original_tax_ids` column, in tax and
 * column order. Odoo stores it as account.tax's original_tax_ids many2many;
 * a fiscal position maps a source tax to the alternative that replaces it.
 */
export function auTaxAlternativeLinks(
  taxes: readonly AuTaxBundleRow[] = AU_TAXES,
): readonly AuTaxAlternativeLink[] {
  return taxes.flatMap((tax) =>
    tax.originalTaxXmlids.map((originalTaxXmlid) => ({ taxXmlid: tax.xmlid, originalTaxXmlid })),
  );
}

/** One `children_tax_ids` entry: group tax `taxXmlid` contains `childTaxXmlid`. */
export interface AuTaxChildrenLink {
  readonly taxXmlid: string;
  readonly childTaxXmlid: string;
}

/** The group-tax composition graph, in tax and column order. */
export function auTaxChildrenLinks(
  taxes: readonly AuTaxBundleRow[] = AU_TAXES,
): readonly AuTaxChildrenLink[] {
  return taxes.flatMap((tax) =>
    tax.childrenTaxXmlids.map((childTaxXmlid) => ({ taxXmlid: tax.xmlid, childTaxXmlid })),
  );
}

/**
 * Every distinct tax tag name on the repartition lines, first-seen order.
 * Odoo's chart loader creates account.account.tag rows (applicability
 * 'taxes') for these names through _get_tag_mapper
 * (chart_template.py:1287-1344).
 */
export function auTaxTagNames(taxes: readonly AuTaxBundleRow[] = AU_TAXES): readonly string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      for (const name of line.tagNames) {
        if (seen.has(name)) continue;
        seen.add(name);
        names.push(name);
      }
    }
  }
  return names;
}
