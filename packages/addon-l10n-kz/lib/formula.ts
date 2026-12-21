/**
 * Formula readers for account.report expressions.
 *
 * tax_tags: the tag name is the formula with its leading '-' removed, exactly
 * as account.account.tag._get_tax_tags_domain compares it
 * (addons/account/models/account_account_tag.py:87-95). The domain's country
 * and applicability='taxes' conditions are lookup filters, not part of the
 * name.
 *
 * aggregation: terms are line_code.expression_label pairs, split on the
 * arithmetic operators after removing whitespace and parentheses, skipping
 * numeric terms (addons/account/models/account_report.py:969-995). The result
 * mirrors _get_aggregation_terms_details: line code -> referenced labels.
 */

/** The account.account.tag name a tax_tags formula reads. */
export function taxTagName(formula: string): string {
  return formula.replace(/^-+/, '');
}

/**
 * The line codes and expression labels an aggregation formula reads.
 * Throws on a non-numeric term that is not a single line_code.label pair,
 * like Odoo's tuple unpacking of term.split('.').
 */
export function aggregationTerms(formula: string): Map<string, Set<string>> {
  const totalsByCode = new Map<string, Set<string>>();
  const compact = formula.replace(/[\s()]/g, '');
  for (const term of compact.split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const parts = term.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new Error(`invalid aggregation term: ${term}`);
    }
    const [lineCode, label] = parts as [string, string];
    const labels = totalsByCode.get(lineCode) ?? new Set<string>();
    labels.add(label);
    totalsByCode.set(lineCode, labels);
  }
  return totalsByCode;
}
