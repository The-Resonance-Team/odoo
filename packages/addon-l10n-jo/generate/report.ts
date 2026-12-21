/**
 * Tax report structure of l10n_jo (Odoo 20) as a typed bundle.
 *
 * The XML is read the way Odoo's XML loader reads it
 * (odoo/tools/convert.py:381-482, :650-666):
 * - `<odoo>` has no auto_sequence attribute here, so the loader assigns no
 *   sequence: a record without an explicit sequence keeps the Integer
 *   default 0 (unlike l10n_vn, whose root sets auto_sequence).
 * - Nested records inside a one2many field are created after their parent,
 *   in document order, which is the order kept here.
 * - A line's foldability is the explicit XML value when set, else
 *   _compute_foldability (account_report.py:490-502) with no groupby:
 *   children => always_unfolded, any aggregation/external expression =>
 *   never_unfolded, else always_unfolded.
 * - hierarchy_level is the stored value after _compute_hierarchy_level
 *   (account_report.py:468-476): explicit XML value, else root 1 or
 *   parent level + 3/+2.
 */
import type {
  JoReportColumn,
  JoReportExpression,
  JoReportFoldability,
  JoReportLine,
  JoReportReferences,
  JoTaxReport,
} from '../lib/report';
import { evalOf, recordsIn, refOf, textOf, type XmlRecord } from './xml';

function nameOf(record: XmlRecord): { en_US?: string; ar_001?: string } {
  const en = textOf(record, 'name');
  const ar = textOf(record, 'name@ar_001');
  const out: { en_US?: string; ar_001?: string } = {};
  if (en) out.en_US = en;
  if (ar) out.ar_001 = ar;
  return out;
}

/**
 * Odoo stores a char field's XML text verbatim, but evaluates formulas after
 * removing whitespace and parentheses. The bundle keeps one normalized line
 * (runs of whitespace collapsed) so it diffs cleanly; the terms are unchanged.
 */
function normalizeFormula(text: string | null): string {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

function referencesOf(engine: string, formula: string): JoReportReferences {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  if (engine === 'tax_tags') {
    // _get_tax_tags_domain: the name is the formula without a leading sign.
    tags.push(formula.replace(/^-/, '').trim());
  } else if (engine === 'aggregation') {
    // _get_aggregation_terms_details: split on operators after removing
    // whitespace and parentheses; every non-numeric term is code.label.
    const terms = formula.replace(/[\s()]/g, '').split(/[-+/*]/);
    for (const term of terms) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const [lineCode] = term.split('.');
      if (!lineCode || !term.includes('.')) {
        throw new Error(`aggregation term without a line code: ${term}`);
      }
      if (!lineCodes.includes(lineCode)) lineCodes.push(lineCode);
    }
  } else if (engine === 'account_codes') {
    throw new Error('account_codes engine is not used by l10n_jo; extend the generator first');
  }
  return { tags, lineCodes, accountCodes: [] };
}

function expressionFrom(record: XmlRecord): JoReportExpression {
  const engine = textOf(record, 'engine') ?? '';
  const formula = normalizeFormula(textOf(record, 'formula'));
  const rawCarryover = evalOf(record, 'carryover_target') ?? textOf(record, 'carryover_target');
  return {
    xmlid: record.id,
    label: textOf(record, 'label') ?? '',
    engine,
    formula,
    subformula: textOf(record, 'subformula'),
    dateScope: textOf(record, 'date_scope') ?? 'strict_range',
    // eval="False" clears the many2one; a text value names the target expression.
    carryoverTarget: rawCarryover === null || rawCarryover === 'False' ? null : rawCarryover,
    references: referencesOf(engine, formula),
  };
}

function foldabilityOf(
  record: XmlRecord,
  expressions: readonly JoReportExpression[],
): JoReportFoldability {
  const explicit = textOf(record, 'foldability');
  if (explicit) return explicit as JoReportFoldability;
  if (recordsIn(record, 'children_ids').length > 0) return 'always_unfolded';
  if (expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')) {
    return 'never_unfolded';
  }
  return 'always_unfolded';
}

/**
 * Effective hierarchy_level after _compute_hierarchy_level
 * (account_report.py:468-476): an explicit XML value wins (sections set 0),
 * a root line is 1, a child is parent + 3 when the parent is 0, else + 2.
 */
function hierarchyLevelOf(record: XmlRecord, parent: JoReportLine | null): number {
  const explicit = textOf(record, 'hierarchy_level');
  if (explicit !== null) return Number(explicit);
  if (parent === null) return 1;
  return parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2);
}

function addLine(record: XmlRecord, parent: JoReportLine | null, out: JoReportLine[]): void {
  const expressions = recordsIn(record, 'expression_ids').map(expressionFrom);
  const line: JoReportLine = {
    xmlid: record.id,
    code: textOf(record, 'code'),
    name: nameOf(record),
    hierarchyLevel: hierarchyLevelOf(record, parent),
    parentXmlid: parent?.xmlid ?? null,
    sequence: Number(textOf(record, 'sequence') ?? '0'),
    foldability: foldabilityOf(record, expressions),
    expressions,
  };
  out.push(line);
  for (const child of recordsIn(record, 'children_ids')) addLine(child, line, out);
}

function columnFrom(record: XmlRecord): JoReportColumn {
  return {
    xmlid: record.id,
    sequence: Number(textOf(record, 'sequence') ?? '0'),
    name: nameOf(record),
    expressionLabel: textOf(record, 'expression_label') ?? '',
    // account.report.column.figure_type default is monetary.
    figureType: textOf(record, 'figure_type') ?? 'monetary',
  };
}

/** Build the report bundle from the single account.report record. */
export function reportFrom(report: XmlRecord): JoTaxReport {
  const lines: JoReportLine[] = [];
  for (const line of recordsIn(report, 'line_ids')) addLine(line, null, lines);
  return {
    xmlid: report.id,
    name: nameOf(report),
    countryRef: refOf(report, 'country_id') ?? '',
    rootReportRef: refOf(report, 'root_report_id') ?? '',
    allowForeignVat: evalOf(report, 'allow_foreign_vat') === 'True',
    availabilityCondition: textOf(report, 'availability_condition'),
    sequence: Number(textOf(report, 'sequence') ?? '0'),
    columns: recordsIn(report, 'column_ids').map(columnFrom),
    lines,
  };
}
