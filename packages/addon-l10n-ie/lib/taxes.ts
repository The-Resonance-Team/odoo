import { IE_ACCOUNTS, IE_TAXES, type IeAccountBundleRow, type IeTaxBundleRow } from './bundle';

/**
 * The account rows a tax repartition line references, unique and in chart
 * bundle order.
 *
 * Source: l10n_ie/data/template/account.tax-ie.csv
 * (repartition_line_ids/account_id). The chart loader resolves these refs
 * before taxes are written (addons/account/models/chart_template.py,
 * _load_records), so a loader only needs this closure, not the whole chart.
 */
export function ieTaxAccountClosure(
  taxes: readonly IeTaxBundleRow[] = IE_TAXES,
  accounts: readonly IeAccountBundleRow[] = IE_ACCOUNTS,
): readonly IeAccountBundleRow[] {
  const referenced = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid) referenced.add(line.accountXmlid);
    }
  }
  return accounts.filter((account) => referenced.has(account.xmlid));
}

/** Taxes whose CSV `fiscal_position_ids` column links them to a position. */
export function ieTaxesForFiscalPosition(
  fiscalPositionXmlid: string,
  taxes: readonly IeTaxBundleRow[] = IE_TAXES,
): readonly IeTaxBundleRow[] {
  return taxes.filter((tax) => tax.fiscalPositionXmlids.includes(fiscalPositionXmlid));
}

/** One `original_tax_ids` entry: `taxXmlid` replaces `originalTaxXmlid`. */
export interface IeTaxAlternativeLink {
  readonly taxXmlid: string;
  readonly originalTaxXmlid: string;
}

/**
 * The tax-alternative graph of the CSV `original_tax_ids` column, in tax and
 * column order. Odoo stores it as account.tax's original_tax_ids many2many;
 * a fiscal position maps a source tax to the alternative that replaces it.
 */
export function ieTaxAlternativeLinks(
  taxes: readonly IeTaxBundleRow[] = IE_TAXES,
): readonly IeTaxAlternativeLink[] {
  return taxes.flatMap((tax) =>
    tax.originalTaxXmlids.map((originalTaxXmlid) => ({ taxXmlid: tax.xmlid, originalTaxXmlid })),
  );
}

/**
 * Every distinct tax tag name on the repartition lines, first-seen order.
 * Odoo's chart loader creates account.account.tag rows (applicability
 * 'taxes') for these names through _get_tag_mapper
 * (chart_template.py:1287-1344).
 */
export function ieTaxTagNames(taxes: readonly IeTaxBundleRow[] = IE_TAXES): readonly string[] {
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
