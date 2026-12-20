// Formula reference parsing of Odoo 20 account.report.expression.
// Sources:
//   odoo-old/addons/account/models/account_report.py:972-995
//     (_get_aggregation_terms_details)
//   odoo-old/addons/account/models/account_report.py:27-35, 738-760
//     (account_codes engine regex and _check_formula)
//   odoo-old/addons/account/models/account_account_tag.py:87-95
//     (_get_tax_tags_domain)
// Pure string functions: the caller owns the report rows.

import { BgError } from './errors';

function invalidFormula(formula: string): BgError {
  return new BgError('invalid_formula', `invalid_formula: ${formula}`);
}

export interface TaxTagReference {
  /** account.account.tag.name, after Python's formula.lstrip('-'). */
  readonly tagName: string;
  /** Whether the formula's leading minus signs make the amount negative. */
  readonly negated: boolean;
}

/**
 * _get_tax_tags_domain (account_account_tag.py:87-95): the tag name is the
 * formula with every leading '-' stripped. The sign is applied by the report
 * engine, which is not ported: an odd number of leading minus signs negates.
 */
export function taxTagReference(formula: string): TaxTagReference {
  const tagName = formula.replace(/^-+/, '');
  if (tagName === '') throw invalidFormula(formula);
  return { tagName, negated: (formula.length - tagName.length) % 2 === 1 };
}

/**
 * _get_aggregation_terms_details (account_report.py:972-995): strip spaces and
 * parentheses, split on the arithmetic operators, drop numeric constants, and
 * read every remaining `line_code.expression_label` term. Returns line code to
 * the set of expression labels it reads, in first-seen order.
 */
export function aggregationTerms(formula: string): ReadonlyMap<string, ReadonlySet<string>> {
  const totals = new Map<string, Set<string>>();
  const cleaned = formula.replace(/[\s()]/g, '');
  for (const term of cleaned.split(/[-+/*]/)) {
    if (term === '' || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const parts = term.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) throw invalidFormula(formula);
    const [lineCode, totalName] = parts as [string, string];
    const labels = totals.get(lineCode) ?? new Set<string>();
    labels.add(totalName);
    totals.set(lineCode, labels);
  }
  return totals;
}

export interface AccountCodeTerm {
  readonly sign: '+' | '-';
  readonly prefix: string;
  readonly excludedPrefixes: readonly string[];
  readonly balanceCharacter: 'D' | 'C' | null;
}

// ACCOUNT_CODES_ENGINE_TERM_REGEX (account_report.py:28-35), same groups.
const ACCOUNT_CODE_TERM =
  /^([+-]?)((?:[A-Za-z\d.]*|tag\([\w.]+\))(?:(?=\\)|(?<=[^CD])))(?:\\\((([A-Za-z\d.]+,)*[A-Za-z\d.]*)\))?([DC]?)$/;

/**
 * Account code prefixes of an account_codes formula
 * (ACCOUNT_CODES_ENGINE_SPLIT_REGEX, account_report.py:27): whitespace is
 * removed, tokens start at each sign, and each token is a sign, a prefix,
 * an optional exclusion list written `\(1,2)` and an optional D/C balance
 * character. A token the Odoo regex rejects is an invalid formula (the
 * _check_formula ValidationError).
 */
export function accountCodeTerms(formula: string): readonly AccountCodeTerm[] {
  const cleaned = formula.replace(/\s+/g, '');
  const terms: AccountCodeTerm[] = [];
  for (const token of cleaned.split(/(?=[+-])/)) {
    if (token === '') continue;
    const match = ACCOUNT_CODE_TERM.exec(token);
    if (!match) throw invalidFormula(formula);
    const [, sign, prefix, excluded, , balance] = match;
    if (!prefix) throw invalidFormula(formula);
    terms.push({
      sign: sign === '-' ? '-' : '+',
      prefix,
      excludedPrefixes: excluded ? excluded.split(',').filter((item) => item !== '') : [],
      balanceCharacter: balance === 'D' || balance === 'C' ? balance : null,
    });
  }
  return terms;
}
