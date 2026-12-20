import {
  LV_ACCOUNTS,
  LV_FISCAL_POSITIONS,
  LV_TAGS,
  LV_TAXES,
  LV_TAX_GROUPS,
  type LvAccountBundleRow,
  type LvFiscalPositionBundleRow,
  type LvTagBundleRow,
  type LvTaxBundleRow,
  type LvTaxGroupBundleRow,
} from './bundle';
import { LvDataError } from './errors';
import { lvAggregationTerms } from './formula';
import { LV_TAX_REPORT, type LvTaxReport } from './report';

export interface LvVerificationInput {
  readonly accounts?: readonly LvAccountBundleRow[];
  readonly taxGroups?: readonly LvTaxGroupBundleRow[];
  readonly fiscalPositions?: readonly LvFiscalPositionBundleRow[];
  readonly tags?: readonly LvTagBundleRow[];
  readonly taxes?: readonly LvTaxBundleRow[];
  readonly report?: LvTaxReport;
}

/** An aggregation term that names no expression of the report. */
export interface LvUnresolvedAggregation {
  readonly expressionXmlid: string;
  readonly lineCode: string;
  readonly label: string;
}

export interface LvVerification {
  /** Declared tax tags plus tags created by tax_tags report expressions. */
  readonly knownTagNames: readonly string[];
  /** Odoo's aggregation expansion silently ignores these (account_report.py:946-957). */
  readonly unresolvedAggregations: readonly LvUnresolvedAggregation[];
}

/**
 * Referential verification of the LV bundle and report as Odoo reads them at
 * chart-install time: tax-group, fiscal-position, original-tax and account
 * xmlids must resolve, every tax repartition tag name must exist (a declared
 * tax tag or one created by a tax_tags expression, chart_template.py:1297-1332),
 * line codes must be unique (account_report.py:464), expression labels unique
 * per line, and aggregation terms are reported when they resolve to nothing.
 * The shipped data passes with an empty unresolved list.
 */
export function verifyLvData(input: LvVerificationInput = {}): LvVerification {
  const accounts = input.accounts ?? LV_ACCOUNTS;
  const taxGroups = input.taxGroups ?? LV_TAX_GROUPS;
  const fiscalPositions = input.fiscalPositions ?? LV_FISCAL_POSITIONS;
  const tags = input.tags ?? LV_TAGS;
  const taxes = input.taxes ?? LV_TAXES;
  const report = input.report ?? LV_TAX_REPORT;

  const accountXmlids = new Set(accounts.map((row) => row.xmlid));
  const taxGroupXmlids = new Set(taxGroups.map((row) => row.xmlid));
  const taxXmlids = new Set(taxes.map((row) => row.xmlid));
  const fiscalPositionXmlids = new Set(fiscalPositions.map((row) => row.xmlid));

  const linesByCode = new Map<string, (typeof report.lines)[number]>();
  const reportTagNames = new Set<string>();
  for (const line of report.lines) {
    if (linesByCode.has(line.code)) {
      throw new LvDataError('duplicate_line_code', `duplicate_line_code: ${line.code}`);
    }
    linesByCode.set(line.code, line);
    const labels = new Set<string>();
    for (const expression of line.expressions) {
      if (labels.has(expression.label)) {
        throw new LvDataError(
          'duplicate_expression_label',
          `duplicate_expression_label: ${line.code}.${expression.label}`,
        );
      }
      labels.add(expression.label);
      if (expression.engine === 'tax_tags') {
        for (const tag of expression.references.tags) reportTagNames.add(tag);
      }
    }
  }

  // Odoo's tag mapper searches applicability 'taxes' only
  // (account_account_tag.py:87-95); tax_tags expressions create such tags.
  const knownTagNames = new Set([
    ...tags.filter((tag) => tag.applicability === 'taxes').map((tag) => tag.name),
    ...reportTagNames,
  ]);

  for (const tax of taxes) {
    if (tax.taxGroupXmlid && !taxGroupXmlids.has(tax.taxGroupXmlid)) {
      throw new LvDataError(
        'missing_tax_group',
        `missing_tax_group: ${tax.xmlid} -> ${tax.taxGroupXmlid}`,
      );
    }
    for (const fiscalPosition of tax.fiscalPositionXmlids) {
      if (!fiscalPositionXmlids.has(fiscalPosition)) {
        throw new LvDataError(
          'missing_fiscal_position',
          `missing_fiscal_position: ${tax.xmlid} -> ${fiscalPosition}`,
        );
      }
    }
    for (const original of tax.originalTaxXmlids) {
      if (!taxXmlids.has(original)) {
        throw new LvDataError(
          'missing_original_tax',
          `missing_original_tax: ${tax.xmlid} -> ${original}`,
        );
      }
    }
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
        throw new LvDataError(
          'missing_account',
          `missing_account: ${tax.xmlid} -> ${line.accountXmlid}`,
        );
      }
      for (const tag of line.tagNames) {
        if (!knownTagNames.has(tag)) {
          throw new LvDataError('missing_tag_name', `missing_tag_name: ${tax.xmlid} -> ${tag}`);
        }
      }
    }
  }

  const unresolvedAggregations: LvUnresolvedAggregation[] = [];
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      if (expression.engine !== 'aggregation') continue;
      for (const term of lvAggregationTerms(expression.formula)) {
        const target = linesByCode.get(term.lineCode);
        if (!target || !target.expressions.some((candidate) => candidate.label === term.label)) {
          unresolvedAggregations.push({
            expressionXmlid: expression.xmlid,
            lineCode: term.lineCode,
            label: term.label,
          });
        }
      }
    }
  }

  return { knownTagNames: [...knownTagNames].sort(), unresolvedAggregations };
}
