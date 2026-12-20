import { BG_ACCOUNTS, BG_FISCAL_POSITIONS, BG_TAG_NAMES, BG_TAXES, BG_TAX_GROUPS } from './bundle';
import { BgError } from './errors';
import { BG_TAX_REPORT, bgReportExpressions, bgReportLineCodes } from './report';
import { bgChartTemplateDefaults } from './template-defaults';

/**
 * Self-consistency of the generated BG bundle and report structure.
 *
 * Every reference a row makes must resolve inside the same committed data:
 * a tax's group, fiscal positions and original taxes; a repartition line's
 * account and tag names; a report line's parent; an aggregation formula's line
 * codes; a report tax tag. The chart-template defaults are checked by their own
 * fail-closed assertion. Throws BgError('inconsistent_bundle') on the first
 * broken reference and returns the counts it walked.
 */
export interface BgBundleSummary {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly fiscalPositions: number;
  readonly tagNames: number;
  readonly reportColumns: number;
  readonly reportLines: number;
  readonly reportExpressions: number;
}

function inconsistent(detail: string): BgError {
  return new BgError('inconsistent_bundle', `inconsistent_bundle: ${detail}`);
}

function unique(values: readonly string[], what: string): Set<string> {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) throw inconsistent(`duplicate ${what} ${value}`);
    seen.add(value);
  }
  return seen;
}

function require(known: ReadonlySet<string>, value: string, what: string): void {
  if (!known.has(value)) throw inconsistent(`${what} does not resolve: ${value}`);
}

export function verifyBgBundle(): BgBundleSummary {
  const accountXmlids = unique(
    BG_ACCOUNTS.map((row) => row.xmlid),
    'account xmlid',
  );
  const groupXmlids = unique(
    BG_TAX_GROUPS.map((row) => row.xmlid),
    'tax group xmlid',
  );
  const taxXmlids = unique(
    BG_TAXES.map((row) => row.xmlid),
    'tax xmlid',
  );
  const positionXmlids = unique(
    BG_FISCAL_POSITIONS.map((row) => row.xmlid),
    'fiscal position xmlid',
  );
  unique(BG_TAG_NAMES, 'tag name');

  const bundleTagNames = new Set(
    BG_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
  );
  for (const tag of bundleTagNames) require(new Set(BG_TAG_NAMES), tag, 'tax tag name');
  if (bundleTagNames.size !== BG_TAG_NAMES.length) {
    throw inconsistent('BG_TAG_NAMES is not exactly the tax tag union');
  }

  let repartitionLines = 0;
  for (const tax of BG_TAXES) {
    if (tax.taxGroupXmlid !== null) require(groupXmlids, tax.taxGroupXmlid, 'tax group');
    for (const position of tax.fiscalPositionXmlids) {
      require(positionXmlids, position, 'tax fiscal position');
    }
    for (const original of tax.originalTaxXmlids) require(taxXmlids, original, 'original tax');
    for (const line of tax.repartitionLines) {
      repartitionLines += 1;
      if (line.accountXmlid !== null)
        require(accountXmlids, line.accountXmlid, 'repartition account');
    }
  }

  bgChartTemplateDefaults();

  const lineXmlids = unique(
    BG_TAX_REPORT.lines.map((line) => line.xmlid),
    'report line xmlid',
  );
  const lineCodes = bgReportLineCodes();
  unique(
    BG_TAX_REPORT.lines.map((line) => line.code).filter((code): code is string => code !== null),
    'report line code',
  );
  for (const line of BG_TAX_REPORT.lines) {
    if (line.parentXmlid !== null) require(lineXmlids, line.parentXmlid, 'report line parent');
  }
  const expressions = bgReportExpressions();
  unique(
    expressions.map((expression) => expression.xmlid),
    'report expression xmlid',
  );
  const reportTags = new Set(expressions.flatMap((expression) => expression.references.tags));
  for (const tag of bundleTagNames) require(reportTags, tag, 'reported tax tag');
  for (const expression of expressions) {
    for (const code of expression.references.lineCodes) {
      require(lineCodes, code, 'aggregation line code');
    }
  }

  return {
    accounts: BG_ACCOUNTS.length,
    taxGroups: BG_TAX_GROUPS.length,
    taxes: BG_TAXES.length,
    repartitionLines,
    fiscalPositions: BG_FISCAL_POSITIONS.length,
    tagNames: BG_TAG_NAMES.length,
    reportColumns: BG_TAX_REPORT.columns.length,
    reportLines: BG_TAX_REPORT.lines.length,
    reportExpressions: expressions.length,
  };
}
