import { boolOf, translated } from './values';
import { childRecords, fieldNode, fieldText, parseXml, type XmlNode } from './xml';

interface LineRecord {
  readonly record: XmlNode;
  readonly parentXmlid: string | null;
}

function collectLines(
  field: XmlNode | undefined,
  parentXmlid: string | null,
  out: LineRecord[],
): void {
  if (!field) return;
  for (const record of childRecords(field)) {
    if (record.attrs.model !== 'account.report.line') continue;
    const xmlid = record.attrs.id ?? '';
    out.push({ record, parentXmlid });
    collectLines(fieldNode(record, 'children_ids'), xmlid, out);
  }
}

function refOf(record: XmlNode, name: string): string | null {
  return fieldNode(record, name)?.attrs.ref ?? null;
}

/** Boolean field given either as text ('1') or as an eval attribute ('True'). */
function fieldBool(record: XmlNode, name: string): boolean | null {
  const field = fieldNode(record, name);
  if (!field) return null;
  if (field.attrs.eval !== undefined) return boolOf(field.attrs.eval);
  return boolOf(field.text.trim());
}

/** What a verbatim formula reads (account_report.py:972-1015). */
function referencesOf(
  engine: string,
  formula: string,
): { tags: string[]; lineCodes: string[]; accountCodes: string[] } {
  if (engine === 'tax_tags') {
    const tag = formula.trim().replace(/^-\s*/, '').trim();
    return { tags: tag ? [tag] : [], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    const lineCodes = [
      ...new Set(
        [...formula.matchAll(/([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)/g)].map(
          (m) => m[1] as string,
        ),
      ),
    ];
    return { tags: [], lineCodes, accountCodes: [] };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

/**
 * account.report rows of an Odoo data XML file, with their columns, line tree
 * and expressions. Sequence stays 0 because the EE root has no auto_sequence
 * (odoo/tools/convert.py:473-475); foldability is _compute_foldability
 * (account_report.py:490-502).
 */
export function buildKmdReports(xmlSource: string): {
  reports: readonly unknown[];
  counts: Record<
    | 'reports'
    | 'columns'
    | 'lines'
    | 'expressions'
    | 'taxTagsExpressions'
    | 'aggregationExpressions'
    | 'externalExpressions',
    number
  >;
} {
  const root = parseXml(xmlSource);
  const odooNode = root.children.find((child) => child.name === 'odoo') ?? root;
  const reportRecords = childRecords(odooNode).filter((r) => r.attrs.model === 'account.report');
  const reports = reportRecords.map((record) => {
    const lineRecords: LineRecord[] = [];
    collectLines(fieldNode(record, 'line_ids'), null, lineRecords);
    const lines = lineRecords.map(({ record: lineRecord, parentXmlid }) => {
      const expressions = childRecords(fieldNode(lineRecord, 'expression_ids'))
        .filter((e) => e.attrs.model === 'account.report.expression')
        .map((expression) => {
          const engine = fieldText(expression, 'engine') ?? '';
          const formula = fieldText(expression, 'formula') ?? '';
          return {
            xmlid: expression.attrs.id ?? '',
            label: fieldText(expression, 'label') ?? '',
            engine,
            formula,
            subformula: fieldText(expression, 'subformula'),
            figureType: fieldText(expression, 'figure_type'),
            dateScope: fieldText(expression, 'date_scope') ?? 'strict_range',
            carryoverTarget: fieldText(expression, 'carryover_target'),
            references: referencesOf(engine, formula),
          };
        });
      const hasChildren = childRecords(fieldNode(lineRecord, 'children_ids')).length > 0;
      const aggregates = expressions.some(
        (e) => e.engine === 'aggregation' || e.engine === 'external',
      );
      return {
        xmlid: lineRecord.attrs.id ?? '',
        code: fieldText(lineRecord, 'code'),
        name: translated(
          fieldText(lineRecord, 'name') ?? '',
          fieldText(lineRecord, 'name@et') ?? '',
        ),
        hierarchyLevel: Number(fieldText(lineRecord, 'hierarchy_level') ?? '0'),
        hideIfZero: fieldBool(lineRecord, 'hide_if_zero') ?? false,
        parentXmlid,
        foldability: hasChildren
          ? 'always_unfolded'
          : aggregates
            ? 'never_unfolded'
            : 'always_unfolded',
        sequence: 0,
        expressions,
      };
    });
    const columns = childRecords(fieldNode(record, 'column_ids'))
      .filter((c) => c.attrs.model === 'account.report.column')
      .map((column) => ({
        xmlid: column.attrs.id ?? '',
        // account_report.py:1051: figure_type defaults to monetary.
        figureType: fieldText(column, 'figure_type') ?? 'monetary',
        expressionLabel: fieldText(column, 'expression_label') ?? '',
        name: translated(fieldText(column, 'name') ?? '', fieldText(column, 'name@et') ?? ''),
        sequence: 0,
      }));
    const sectionField = fieldNode(record, 'section_report_ids');
    const sectionRefs = sectionField
      ? [...(sectionField.attrs.eval ?? '').matchAll(/ref\('([^']+)'\)/g)].map(
          (m) => m[1] as string,
        )
      : [];
    return {
      xmlid: record.attrs.id ?? '',
      name: translated(fieldText(record, 'name') ?? '', fieldText(record, 'name@et') ?? ''),
      countryRef: refOf(record, 'country_id'),
      rootReportRef: refOf(record, 'root_report_id'),
      allowForeignVat: fieldBool(record, 'allow_foreign_vat') ?? false,
      availabilityCondition: fieldText(record, 'availability_condition'),
      useSections: fieldBool(record, 'use_sections') ?? false,
      sectionReportRefs: sectionRefs,
      sequence: 0,
      columns,
      lines,
    };
  });
  const allExpressions = reports.flatMap((r) =>
    r.lines.flatMap((l: { expressions: { engine: string }[] }) => l.expressions),
  );
  const counts = {
    reports: reports.length,
    columns: reports.reduce((n, r) => n + r.columns.length, 0),
    lines: reports.reduce((n, r) => n + r.lines.length, 0),
    expressions: allExpressions.length,
    taxTagsExpressions: allExpressions.filter((e) => e.engine === 'tax_tags').length,
    aggregationExpressions: allExpressions.filter((e) => e.engine === 'aggregation').length,
    externalExpressions: allExpressions.filter((e) => e.engine === 'external').length,
  };
  return { reports, counts };
}
