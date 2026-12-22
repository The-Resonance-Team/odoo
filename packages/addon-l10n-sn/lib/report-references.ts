import type { SnReportReferences } from './report-types';

/**
 * Tax tag name of a tax_tags formula, mirroring
 * `account.account.tag._get_tax_tags_domain` (account_account_tag.py:87-95):
 * `formula.lstrip('-')`. Odoo strips every leading dash and nothing else; the
 * tag is then searched by exact name in the company's country.
 */
export function taxTagOfFormula(formula: string): string {
  return formula.replace(/^-+/, '');
}

/**
 * Line codes read by an aggregation formula, mirroring
 * `account.report.line._get_aggregation_terms_details`
 * (account_report.py:972-995): remove spaces and parentheses, split on
 * `-+/*`, ignore empty and numeric terms, and keep the part before the dot of
 * every remaining `line_code.total` term. A term without exactly two parts
 * raises in Odoo (tuple unpacking) and raises here too.
 *
 * Codes are returned once each in first-appearance order; Odoo collects them
 * in a Python set, whose iteration order is unspecified.
 */
export function aggregationLineCodes(formula: string): readonly string[] {
  const codes = new Set<string>();
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const parts = term.split('.');
    if (parts.length !== 2) {
      throw new Error(`invalid aggregation term: ${term}`);
    }
    codes.add(parts[0]);
  }
  return [...codes];
}

/**
 * What one expression's formula reads, following the model code: a tax_tags
 * formula names a tax tag, an aggregation formula names report line codes.
 * Text and external formulas are literal strings. The Senegal report has no
 * account_codes expression, so account code prefixes are not parsed.
 */
export function reportReferences(engine: string, formula: string): SnReportReferences {
  if (engine === 'tax_tags') return { tags: [taxTagOfFormula(formula)], lineCodes: [] };
  if (engine === 'aggregation') return { tags: [], lineCodes: aggregationLineCodes(formula) };
  return { tags: [], lineCodes: [] };
}
