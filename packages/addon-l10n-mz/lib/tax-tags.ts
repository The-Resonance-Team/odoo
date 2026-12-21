import { MZ_TAXES, type MzTaxBundleRow } from './bundle';
import { MZ_TAX_REPORT, type MzTaxReport } from './report';

const distinct = (values: readonly string[]): readonly string[] => [...new Set(values)];

/**
 * Distinct tag names referenced by the MZ tax repartition lines, in first-seen
 * order. Odoo dereferences each CSV tag name against the country's tax tags in
 * _deref_account_tags (addons/account/models/chart_template.py:1337-1345),
 * splitting on TAX_TAG_DELIMITER '||' (chart_template.py:33); the name is the
 * normalized tag name looked up by _get_tag_mapper (chart_template.py:1288-1342).
 */
export function mzTaxTagNames(taxes: readonly MzTaxBundleRow[] = MZ_TAXES): readonly string[] {
  return distinct(taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)));
}

/**
 * Distinct tag names created by the MZ report's tax_tags expressions, in
 * first-seen order. account.report.expression._create_tax_tags
 * (addons/account/models/account_report.py:807-825) creates one
 * account.account.tag per formula, named formula.lstrip('-') after whitespace
 * normalization; _get_tax_tags_domain (account_account_tag.py:87-95) reads it
 * back by the same name in the report's country.
 */
export function mzReportTagNames(report: MzTaxReport = MZ_TAX_REPORT): readonly string[] {
  return distinct(
    report.lines.flatMap((line) =>
      line.expressions
        .filter((expression) => expression.engine === 'tax_tags')
        .flatMap((expression) => expression.references.tags),
    ),
  );
}

export interface MzTaxTagCoverage {
  /** Report tags no tax line references: Odoo loads them, they just stay at zero. */
  readonly unusedTaxTags: readonly string[];
  /** Tax tags no report expression creates: Odoo's tag mapper raises for them. */
  readonly missingTaxTags: readonly string[];
}

/**
 * Cross-check of the two tag sides. In Odoo a tax tag that no report creates
 * is a load error (RedirectWarning "missing tax tag", chart_template.py:
 * 1298-1330), while a report tag that no tax references is harmless; this
 * function classifies each side without raising.
 */
export function mzUnmatchedTaxTags(
  taxes: readonly MzTaxBundleRow[] = MZ_TAXES,
  report: MzTaxReport = MZ_TAX_REPORT,
): MzTaxTagCoverage {
  const taxTags = mzTaxTagNames(taxes);
  const reportTags = mzReportTagNames(report);
  return {
    unusedTaxTags: reportTags.filter((tag) => !taxTags.includes(tag)),
    missingTaxTags: taxTags.filter((tag) => !reportTags.includes(tag)),
  };
}
