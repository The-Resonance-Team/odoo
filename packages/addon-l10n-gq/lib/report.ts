// Equatorial Guinea VAT report structure (transcribed once; never reads odoo-old at runtime).
//
// Provenance: odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_gq/data/account_tax_report_data.xml (226 lines): one
// account.report (account_tax_report_gq), 2 account.report.column, 13
// account.report.line and 20 account.report.expression records. The line tree
// is in report-lines.ts; the shared types in report-types.ts.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of the file
// having a sequence field; odoo/tools/convert.py:473, :628, :662-666), so the
// report is 10, columns 20-30 and lines 40-160 in depth-first document order.
// `hierarchyLevel`: the XML writes 0 on the three top-level lines; children get
// _compute_hierarchy_level (account_report.py:468-475), parent level 0 => +3.
// `foldability` reproduces _compute_foldability (account_report.py:490-502)
// with no groupby: children => always_unfolded, an aggregation expression =>
// never_unfolded, else always_unfolded. `figureType` is the column default.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, optional leading '-' and whitespace
// normalized (_get_tax_tags_domain, account_account_tag.py:87-95);
// aggregation formulas are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995).
import { LINE_NODES } from './report-lines';
import {
  column,
  text,
  type GqReportColumn,
  type GqReportFoldability,
  type GqReportLine,
  type GqReportLineNode,
  type GqTaxReport,
} from './report-types';

export type {
  GqReportColumn,
  GqReportExpression,
  GqReportFoldability,
  GqReportLine,
  GqReportReferences,
  GqTaxReport,
} from './report-types';

const foldabilityOf = (node: GqReportLineNode): GqReportFoldability => {
  if (node.children && node.children.length > 0) return 'always_unfolded';
  const aggregates = node.expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  return aggregates ? 'never_unfolded' : 'always_unfolded';
};

function flattenLines(
  nodes: readonly GqReportLineNode[],
  parent: GqReportLine | null,
  out: GqReportLine[],
): void {
  for (const node of nodes) {
    const hierarchyLevel =
      node.xmlHierarchyLevel ??
      (parent === null ? 1 : parent.hierarchyLevel === 0 ? 3 : parent.hierarchyLevel + 2);
    const line: GqReportLine = {
      xmlid: node.xmlid,
      code: node.code,
      name: node.name,
      hierarchyLevel,
      parentXmlid: parent?.xmlid ?? null,
      // The auto_sequence counter is 10 for the report, 20-30 for the two
      // columns, then one step per line in depth-first document order.
      sequence: 40 + out.length * 10,
      foldability: foldabilityOf(node),
      expressions: node.expressions,
    };
    out.push(line);
    flattenLines(node.children ?? [], line, out);
  }
}

const LINES: GqReportLine[] = [];
flattenLines(LINE_NODES, null, LINES);

const COLUMNS: readonly GqReportColumn[] = [
  // account_tax_report_gq_balance, XML line 11
  column('account_tax_report_gq_balance', 20, text('Base'), 'base'),
  // account_tax_report_gq_tax, XML line 15
  column('account_tax_report_gq_tax', 30, text('Tax', 'Impuesto'), 'tax'),
];

export const GQ_TAX_REPORT: GqTaxReport = {
  // account_tax_report_gq, XML line 3
  xmlid: 'account_tax_report_gq',
  name: text('VAT Report', 'Informe Fiscal'),
  countryRef: 'base.gq',
  rootReportRef: 'account.generic_tax_report',
  allowForeignVat: true,
  availabilityCondition: 'country',
  sequence: 10,
  columns: COLUMNS,
  lines: LINES,
};
