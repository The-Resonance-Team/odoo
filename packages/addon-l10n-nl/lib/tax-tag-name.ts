/**
 * Tax tag names and report formulas.
 *
 * Odoo creates one account.account.tag per tax tag name from the tax report
 * expressions: the stored name is the formula with whitespace collapsed and
 * leading dashes stripped (account_report.py:815-825 and :1009-1016). The tax
 * CSV tag names are matched against those tags after the same whitespace
 * normalization (chart_template.py:1292-1330). The leading '-' of a report
 * formula means "subtract this tag" and is not part of the tag name.
 */

/** Collapse whitespace exactly like Odoo's tax tag lookup: strip, then \s+ -> ' '. */
export function normalizeNlTaxTagName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** A parsed tax_tags report formula such as '-1a (omzet)'. */
export interface NlTaxTagFormula {
  /** The account.account.tag name, e.g. '1a (omzet)'. */
  readonly tagName: string;
  /** True when the formula starts with '-', i.e. the tag is subtracted. */
  readonly negate: boolean;
}

/** Parse a tax_tags expression formula into its tag name and sign. */
export function parseNlTaxTagFormula(formula: string): NlTaxTagFormula {
  const normalized = normalizeNlTaxTagName(formula);
  const tagName = normalized.replace(/^-+/, '');
  return { tagName, negate: tagName !== normalized };
}
