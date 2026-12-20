/** F29 tax report structure of l10n_cl/data/account_tax_report_data.xml. */
import { translations } from './values';
import { childElements, fieldElement, fieldOf, parseXml, records, type XmlElement } from './xml';

export interface ReportExpressionRow {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  /** Tax tag names a tax_tags formula reads (leading '-' and whitespace normalized). */
  references: readonly string[];
}

export interface ReportLineRow {
  xmlid: string;
  code: string | null;
  name: Record<string, string>;
  parentXmlid: string | null;
  /** hierarchy_level as written in the XML (0 when absent; Odoo computes the stored one). */
  xmlHierarchyLevel: number;
  sequence: number;
  foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  expressions: readonly ReportExpressionRow[];
}

export interface ReportColumnRow {
  xmlid: string;
  sequence: number;
  name: Record<string, string>;
  expressionLabel: string;
  figureType: string;
}

export interface ReportData {
  xmlid: string;
  name: Record<string, string>;
  countryRef: string | null;
  rootReportRef: string | null;
  allowForeignVat: boolean | null;
  availabilityCondition: string | null;
  sequence: number;
  columns: readonly ReportColumnRow[];
  lines: readonly ReportLineRow[];
}

/** Odoo's XML loader auto_sequence: one counter shared by models with a sequence field. */
function sequenceCounter(): () => number {
  let next = 10;
  return () => {
    const value = next;
    next += 10;
    return value;
  };
}

function foldabilityOf(line: XmlElement, engines: readonly string[]): ReportLineRow['foldability'] {
  const hasChildren = fieldElement(line, 'children_ids') !== null;
  if (hasChildren) return 'always_unfolded';
  if (engines.some((engine) => engine === 'aggregation' || engine === 'external')) {
    return 'never_unfolded';
  }
  return 'always_unfolded';
}

function taxTagsReference(formula: string): string[] {
  const name = formula.trim().replace(/^-/, '').trim();
  return name ? [name] : [];
}

export function loadReport(xmlText: string): ReportData {
  const root = parseXml(xmlText);
  const odoo = childElements(root, 'odoo')[0];
  if (!odoo) throw new Error('missing <odoo> root');
  const report = records(odoo).find((r) => r.attrs.model === 'account.report');
  if (!report) throw new Error('missing account.report record');
  const nextSequence = sequenceCounter();

  const fields = (record: XmlElement): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const field of childElements(record, 'field')) {
      const name = field.attrs.name;
      if (name) out[name] = fieldOf(record, name) ?? '';
    }
    return out;
  };

  const expressionRows = (line: XmlElement): ReportExpressionRow[] => {
    const holder = fieldElement(line, 'expression_ids');
    if (!holder) return [];
    return records(holder).map((expression) => {
      const f = fields(expression);
      const engine = f['engine'] ?? '';
      const formula = f['formula'] ?? '';
      return {
        xmlid: expression.attrs.id as string,
        label: f['label'] ?? '',
        engine,
        formula,
        subformula: f['subformula'] || null,
        dateScope: f['date_scope'] || 'strict_range',
        carryoverTarget: f['carryover_target'] || null,
        references: engine === 'tax_tags' ? taxTagsReference(formula) : [],
      };
    });
  };

  const lineRows: ReportLineRow[] = [];
  const walkLine = (line: XmlElement, parentXmlid: string | null): void => {
    const f = fields(line);
    const expressions = expressionRows(line);
    const xmlid = line.attrs.id as string;
    lineRows.push({
      xmlid,
      code: f['code'] || null,
      name: translations(f, 'name'),
      parentXmlid,
      xmlHierarchyLevel: Number(f['hierarchy_level'] ?? '0'),
      sequence: nextSequence(),
      foldability: foldabilityOf(
        line,
        expressions.map((e) => e.engine),
      ),
      expressions,
    });
    const children = fieldElement(line, 'children_ids');
    if (children) {
      for (const child of records(children)) walkLine(child, xmlid);
    }
  };

  const reportFields = fields(report);
  const reportSequence = nextSequence();
  const columnsHolder = fieldElement(report, 'column_ids');
  const columns: ReportColumnRow[] = columnsHolder
    ? records(columnsHolder).map((column) => {
        const f = fields(column);
        return {
          xmlid: column.attrs.id as string,
          sequence: nextSequence(),
          name: translations(f, 'name'),
          expressionLabel: f['expression_label'] ?? '',
          // account.report.column.figure_type default (account_report.py:1051).
          figureType: f['figure_type'] || 'monetary',
        };
      })
    : [];
  const linesHolder = fieldElement(report, 'line_ids');
  if (linesHolder) {
    for (const line of records(linesHolder)) walkLine(line, null);
  }

  return {
    xmlid: report.attrs.id as string,
    name: translations(reportFields, 'name'),
    countryRef: reportFields['country_id'] || null,
    rootReportRef: reportFields['root_report_id'] || null,
    allowForeignVat: reportFields['allow_foreign_vat']
      ? reportFields['allow_foreign_vat'] === 'True'
      : null,
    availabilityCondition: reportFields['availability_condition'] || null,
    sequence: reportSequence,
    columns,
    lines: lineRows,
  };
}
