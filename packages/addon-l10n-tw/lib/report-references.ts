import { TW_TAG_NAMES } from './bundle';
import { TwDataError } from './errors';
import { TW_TAX_REPORTS, type TwTaxReport } from './report';

/**
 * What a TW tax report formula reads, following the Odoo engine code.
 *
 * tax_tags: the tag name is `formula.lstrip('-'`)`, with no whitespace
 * stripping and no country filter applied here
 * (_get_tax_tags_domain, addons/account/models/account_account_tag.py:87-95).
 * aggregation: terms are split exactly like
 * account.report.expression._get_aggregation_terms_details
 * (addons/account/models/account_report.py:972-995), including the
 * if_other_expr(above|below) subformula reference.
 * account_codes: terms follow ACCOUNT_CODES_ENGINE_SPLIT_REGEX and
 * ACCOUNT_CODES_ENGINE_TERM_REGEX (account_report.py:28-35, :755-764).
 */

export interface TwAggregationTerm {
  readonly lineCode: string;
  readonly expressionLabels: readonly string[];
}

export interface TwAccountCodeTerm {
  readonly sign: '' | '+' | '-';
  readonly prefix: string;
  readonly excludedPrefixes: readonly string[];
  readonly balanceCharacter: '' | 'D' | 'C';
}

export interface TwReportReferences {
  readonly taxTags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

export interface TwUnmatchedTaxTag {
  readonly reportXmlid: string;
  readonly expressionXmlid: string;
  readonly tagName: string;
}

/** Python str.lstrip('-') strips every leading '-', not just one. */
export function twTaxTagName(formula: string): string {
  return formula.replace(/^-+/, '');
}

const NUMBER_TERM = /^([0-9]*[.])?[0-9]*$/;
const OTHER_EXPR_SUBFORMULA =
  /^if_other_expr_(?:above|below)\((?<lineCode>.+)\.(?<expressionLabel>.+),.+\)$/;

export function twAggregationTermDetails(
  formula: string,
  subformula: string | null = null,
): TwAggregationTerm[] {
  const totals = new Map<string, Set<string>>();
  const add = (lineCode: string, expressionLabel: string): void => {
    const labels = totals.get(lineCode) ?? new Set<string>();
    labels.add(expressionLabel);
    totals.set(lineCode, labels);
  };
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || NUMBER_TERM.test(term)) continue;
    const parts = term.split('.');
    if (parts.length !== 2) {
      throw new TwDataError('invalid_report_formula', `invalid aggregation term: ${term}`);
    }
    add(parts[0] as string, parts[1] as string);
  }
  const other = subformula ? OTHER_EXPR_SUBFORMULA.exec(subformula) : null;
  if (other?.groups)
    add(other.groups['lineCode'] as string, other.groups['expressionLabel'] as string);
  return [...totals].map(([lineCode, labels]) => ({
    lineCode,
    expressionLabels: [...labels],
  }));
}

const ACCOUNT_CODE_TERM =
  /^(?<sign>[+-]?)(?<prefix>(?:[A-Za-z\d.]*|tag\([\w.]+\))(?:(?=\))|(?<=[^CD])))(?:\((?<excluded>(?:[A-Za-z\d]+,)*[A-Za-z\d]*)\))?(?<balance>[DC]?)$/;

export function twAccountCodeTerms(formula: string): TwAccountCodeTerm[] {
  const terms: TwAccountCodeTerm[] = [];
  for (const token of formula.replace(/\s+/g, '').split(/(?=[+-])/)) {
    if (!token) continue;
    const groups = ACCOUNT_CODE_TERM.exec(token)?.groups;
    if (!groups || !groups['prefix']) {
      throw new TwDataError('invalid_report_formula', `invalid account_codes term: ${token}`);
    }
    terms.push({
      sign: (groups['sign'] ?? '') as TwAccountCodeTerm['sign'],
      prefix: groups['prefix'],
      excludedPrefixes: (groups['excluded'] ?? '').split(',').filter((part) => part !== ''),
      balanceCharacter: (groups['balance'] ?? '') as TwAccountCodeTerm['balanceCharacter'],
    });
  }
  return terms;
}

export function twReportReferences(report: TwTaxReport): TwReportReferences {
  const taxTags = new Set<string>();
  const lineCodes = new Set<string>();
  const accountCodes = new Set<string>();
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      if (expression.engine === 'tax_tags') {
        taxTags.add(twTaxTagName(expression.formula));
      } else if (expression.engine === 'aggregation') {
        for (const term of twAggregationTermDetails(expression.formula, expression.subformula)) {
          lineCodes.add(term.lineCode);
        }
      } else if (expression.engine === 'account_codes') {
        for (const term of twAccountCodeTerms(expression.formula)) accountCodes.add(term.prefix);
      }
    }
  }
  return { taxTags: [...taxTags], lineCodes: [...lineCodes], accountCodes: [...accountCodes] };
}

export function twAllReportReferences(
  reports: readonly TwTaxReport[] = TW_TAX_REPORTS,
): TwReportReferences {
  const taxTags = new Set<string>();
  const lineCodes = new Set<string>();
  const accountCodes = new Set<string>();
  for (const report of reports) {
    const references = twReportReferences(report);
    for (const tag of references.taxTags) taxTags.add(tag);
    for (const code of references.lineCodes) lineCodes.add(code);
    for (const code of references.accountCodes) accountCodes.add(code);
  }
  return { taxTags: [...taxTags], lineCodes: [...lineCodes], accountCodes: [...accountCodes] };
}

/**
 * tax_tags references whose name no TW tax repartition line produces: Odoo
 * ships the report formula but no matching tag (a data gap, not a parse error).
 */
export function twUnmatchedTaxTags(
  reports: readonly TwTaxReport[] = TW_TAX_REPORTS,
  tagNames: readonly string[] = TW_TAG_NAMES,
): TwUnmatchedTaxTag[] {
  const known = new Set(tagNames);
  const unmatched: TwUnmatchedTaxTag[] = [];
  for (const report of reports) {
    for (const line of report.lines) {
      for (const expression of line.expressions) {
        if (expression.engine !== 'tax_tags') continue;
        const tagName = twTaxTagName(expression.formula);
        if (!known.has(tagName)) {
          unmatched.push({ reportXmlid: report.xmlid, expressionXmlid: expression.xmlid, tagName });
        }
      }
    }
  }
  return unmatched;
}
