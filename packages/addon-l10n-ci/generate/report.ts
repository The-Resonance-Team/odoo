/**
 * One-off generator for the Ivory Coast VAT report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_ci/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root through
 * generate/index.ts; ODOO_CI_DIR overrides the addon directory.
 *
 * Applied Odoo values, not only XML literals:
 *   - sequence: account.report* Integer default 0. The XML root has no
 *     auto_sequence attribute, so Odoo's XML loader assigns none
 *     (odoo/tools/convert.py:473-475, :661-665).
 *   - hierarchy_level: _compute_hierarchy_level
 *     (addons/account/models/account_report.py:468-478): 1 at the root,
 *     parent + 3 below a root line, parent + 2 below anything deeper.
 *   - foldability: _compute_foldability (account_report.py:490-502) with no
 *     groupby in this report: children => always_unfolded, else an
 *     aggregation/external expression => never_unfolded, else
 *     always_unfolded.
 *   - figure_type 'monetary' and date_scope 'strict_range' are field default
 *     (account_report.py:694-706, :1048-1064).
 *
 * `references` records what each verbatim formula reads:
 *   - tax_tags: the tag name, Odoo's formula.lstrip('-')
 *     (addons/account/models/account_account_tag.py:87-95);
 *   - aggregation: line_code.expression_label terms, split exactly like
 *     _get_aggregation_terms_details (account_report.py:972-995);
 *   - account_codes: account code prefixes per
 *     ACCOUNT_CODES_ENGINE_TERM_REGEX (account_report.py:30-35);
 *   - external/text/domain/reference: literal formulas, no references.
 */
import { resolve } from 'node:path';

import { parseXml, type XmlNode } from './xml';

interface References {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
}

interface GeneratedExpression {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: References;
}

interface GeneratedLine {
  xmlid: string;
  code: string;
  name: { en_US?: string; fr_FR?: string };
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: string;
  expressions: GeneratedExpression[];
}

function field(record: XmlNode, name: string): XmlNode | undefined {
  return record.children.find((child) => child.tag === 'field' && child.attrs.name === name);
}

function text(record: XmlNode, name: string): string {
  return field(record, name)?.text ?? '';
}

function records(node: XmlNode | undefined): XmlNode[] {
  return node ? node.children.filter((child) => child.tag === 'record') : [];
}

function nameOf(record: XmlNode): { en_US?: string; fr_FR?: string } {
  const value: { en_US?: string; fr_FR?: string } = {};
  const english = text(record, 'name');
  const french = text(record, 'name@fr');
  if (english) value.en_US = english;
  if (french) value.fr_FR = french;
  return value;
}

function references(engine: string, formula: string): References {
  const empty: References = { tags: [], lineCodes: [], accountCodes: [] };
  if (engine === 'tax_tags') {
    return { ...empty, tags: [formula.trim().replace(/^-+/, '')].filter(Boolean) };
  }
  if (engine === 'aggregation') {
    const lineCodes = new Set<string>();
    for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      lineCodes.add(term.split('.')[0] as string);
    }
    return { ...empty, lineCodes: [...lineCodes] };
  }
  if (engine === 'account_codes') {
    const accountCodes: string[] = [];
    for (const term of formula.split(/(?=[+-])/)) {
      const match =
        /^(?<sign>[+-]?)(?<prefix>([A-Za-z\d.]*|tag\([\w.]+\))((?=\\)|(?<=[^CD])))(\\((?<excluded>([A-Za-z\d.]+,)*[A-Za-z\d.]*)\\))?(?<balance>[DC]?)$/.exec(
          term,
        );
      const prefix = match?.groups?.['prefix'] ?? '';
      if (prefix && !prefix.startsWith('tag(')) accountCodes.push(prefix);
    }
    return { ...empty, accountCodes };
  }
  return empty;
}

function expressionOf(record: XmlNode): GeneratedExpression {
  const engine = text(record, 'engine');
  const formula = text(record, 'formula');
  const subformula = text(record, 'subformula');
  const carryoverTarget = text(record, 'carryover_target');
  const dateScope = text(record, 'date_scope') || 'strict_range';
  return {
    xmlid: record.attrs.id as string,
    label: text(record, 'label'),
    engine,
    formula,
    subformula: subformula || null,
    dateScope,
    carryoverTarget: carryoverTarget || null,
    references: references(engine, formula),
  };
}

interface PendingLine extends Omit<GeneratedLine, 'hierarchyLevel' | 'foldability'> {
  hasChildren: boolean;
}

function pendingLines(fieldNode: XmlNode | undefined, parentXmlid: string | null): PendingLine[] {
  const result: PendingLine[] = [];
  for (const record of records(fieldNode)) {
    const xmlid = record.attrs.id as string;
    const expressionNodes = records(field(record, 'expression_ids'));
    const childrenField = field(record, 'children_ids');
    result.push({
      xmlid,
      code: text(record, 'code'),
      name: nameOf(record),
      parentXmlid,
      sequence: 0,
      expressions: expressionNodes.map(expressionOf),
      hasChildren: records(childrenField).length > 0,
    });
    result.push(...pendingLines(childrenField, xmlid));
  }
  return result;
}

function hierarchyLevels(lines: readonly PendingLine[]): Map<string, number> {
  const parentOf = new Map(lines.map((line) => [line.xmlid, line.parentXmlid]));
  const levels = new Map<string, number>();
  const levelOf = (xmlid: string): number => {
    const known = levels.get(xmlid);
    if (known !== undefined) return known;
    const parent = parentOf.get(xmlid) ?? null;
    const value = parent === null ? 1 : levelOf(parent) + (levelOf(parent) === 1 ? 3 : 2);
    levels.set(xmlid, value);
    return value;
  };
  for (const line of lines) levelOf(line.xmlid);
  return levels;
}

/** Parse the report XML and write the typed structure to outFile. */
export async function generateReport(addonDir: string, outFile: string): Promise<void> {
  const source = await Bun.file(resolve(addonDir, 'data/account_tax_report_data.xml')).text();
  const root = parseXml(source);
  const report = records(root).find((record) => record.attrs.model === 'account.report');
  if (!report) throw new Error('no account.report record in the report XML');

  const columns = records(field(report, 'column_ids')).map((record) => ({
    xmlid: record.attrs.id as string,
    sequence: 0,
    name: nameOf(record),
    expressionLabel: text(record, 'expression_label'),
    figureType: text(record, 'figure_type') || 'monetary',
  }));

  const pending = pendingLines(field(report, 'line_ids'), null);
  const levels = hierarchyLevels(pending);
  const lines: GeneratedLine[] = pending.map((line) => ({
    xmlid: line.xmlid,
    code: line.code,
    name: line.name,
    hierarchyLevel: levels.get(line.xmlid) as number,
    parentXmlid: line.parentXmlid,
    sequence: line.sequence,
    foldability: line.hasChildren
      ? 'always_unfolded'
      : line.expressions.some(
            (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
          )
        ? 'never_unfolded'
        : 'always_unfolded',
    expressions: line.expressions,
  }));

  const bundle = {
    xmlid: report.attrs.id as string,
    name: nameOf(report),
    countryRef: field(report, 'country_id')?.attrs.ref ?? '',
    rootReportRef: field(report, 'root_report_id')?.attrs.ref ?? '',
    sequence: 0,
    allowForeignVat: field(report, 'allow_foreign_vat')?.attrs.eval === 'True',
    availabilityCondition: text(report, 'availability_condition'),
    columns,
    lines,
  };
  const expressionCount = lines.reduce((total, line) => total + line.expressions.length, 0);
  if (columns.length !== 2 || lines.length !== 23 || expressionCount !== 40) {
    throw new Error(
      `report census drift: expected 2 columns, 23 lines, 40 expressions; got ${columns.length}, ${lines.length}, ${expressionCount}`,
    );
  }
  await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
}
