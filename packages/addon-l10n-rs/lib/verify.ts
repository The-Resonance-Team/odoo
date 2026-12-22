import {
  RS_ACCOUNTS,
  RS_FISCAL_POSITIONS,
  RS_TAX_GROUPS,
  RS_TAXES,
  type RsAccountBundleRow,
  type RsFiscalPositionBundleRow,
  type RsTaxBundleRow,
  type RsTaxGroupBundleRow,
} from './bundle';
import { RsBundleError, type RsBundleErrorCode } from './errors';
import { RS_TAX_REPORT, rsReportExpressions, type RsTaxReport } from './report';
import { rsChartTemplateDefaults } from './template-defaults';

/** One failed cross-reference of the shipped RS bundle. */
export interface RsBundleProblem {
  readonly code: RsBundleErrorCode;
  readonly detail: string;
}

/** Optional override of each bundle section, for checking an edited bundle. */
export interface RsBundleInput {
  readonly accounts?: readonly RsAccountBundleRow[];
  readonly taxGroups?: readonly RsTaxGroupBundleRow[];
  readonly taxes?: readonly RsTaxBundleRow[];
  readonly fiscalPositions?: readonly RsFiscalPositionBundleRow[];
  readonly report?: RsTaxReport;
}

/**
 * Cross-reference checks the pinned l10n_rs data satisfies: every xmlid a
 * template default, tax, fiscal position or report expression points at
 * exists in the same bundle. Returns every problem instead of stopping at the
 * first, so a caller can report all of them.
 */
export function rsBundleProblems(input: RsBundleInput = {}): readonly RsBundleProblem[] {
  const accounts = input.accounts ?? RS_ACCOUNTS;
  const taxGroups = input.taxGroups ?? RS_TAX_GROUPS;
  const taxes = input.taxes ?? RS_TAXES;
  const fiscalPositions = input.fiscalPositions ?? RS_FISCAL_POSITIONS;
  const report = input.report ?? RS_TAX_REPORT;

  const problems: RsBundleProblem[] = [];
  const add = (code: RsBundleErrorCode, detail: string): void => {
    problems.push({ code, detail });
  };

  try {
    rsChartTemplateDefaults(accounts, taxes, taxGroups);
  } catch (error) {
    if (!(error instanceof RsBundleError)) throw error;
    add(error.code, error.message);
  }

  const accountXmlids = new Set(accounts.map((row) => row.xmlid));
  const taxXmlids = new Set(taxes.map((row) => row.xmlid));
  const groupXmlids = new Set(taxGroups.map((row) => row.xmlid));
  const positionXmlids = new Set(fiscalPositions.map((row) => row.xmlid));

  for (const tax of taxes) {
    if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
      add('unknown_tax_group', `tax ${tax.xmlid} references tax group ${tax.taxGroupXmlid}`);
    }
    for (const position of tax.fiscalPositionXmlids) {
      if (!positionXmlids.has(position)) {
        add('unknown_fiscal_position', `tax ${tax.xmlid} references ${position}`);
      }
    }
    for (const original of tax.originalTaxXmlids) {
      if (!taxXmlids.has(original)) {
        add('unknown_tax', `tax ${tax.xmlid} references original tax ${original}`);
      }
    }
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
        add('unknown_account', `tax ${tax.xmlid} repartition references ${line.accountXmlid}`);
      }
    }
  }

  for (const position of fiscalPositions) {
    for (const mapping of position.accountMappings) {
      for (const xmlid of [mapping.sourceAccountXmlid, mapping.destinationAccountXmlid]) {
        if (!accountXmlids.has(xmlid)) {
          add('unknown_account', `fiscal position ${position.xmlid} maps ${xmlid}`);
        }
      }
    }
  }

  const groupCountryRefs = new Set(
    taxGroups.flatMap((row) => (row.countryCode ? [`base.${row.countryCode.toLowerCase()}`] : [])),
  );
  if (!groupCountryRefs.has(report.countryRef)) {
    add(
      'inconsistent_country',
      `report country ${report.countryRef} is not declared by a tax group`,
    );
  }

  const tagNames = new Set(
    taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
  );
  const lineCodes = new Set(report.lines.flatMap((line) => (line.code ? [line.code] : [])));
  for (const expression of rsReportExpressions(report)) {
    for (const tag of expression.references.tags) {
      if (!tagNames.has(tag)) add('missing_tax_tag', `report reads tag ${tag}`);
    }
    for (const code of expression.references.lineCodes) {
      if (!lineCodes.has(code)) {
        add('unknown_report_line', `report aggregates ${code}`);
      }
    }
  }
  return problems;
}

/** Throw the first problem as a typed RsBundleError. */
export function assertRsBundle(input: RsBundleInput = {}): void {
  const [first] = rsBundleProblems(input);
  if (first) throw new RsBundleError(first.code, first.detail);
}
