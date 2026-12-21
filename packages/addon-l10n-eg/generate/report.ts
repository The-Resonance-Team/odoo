/**
 * Tax report structure of l10n_eg/data/account_tax_report_data.xml.
 *
 * The XML creates account.report, account.report.column, account.report.line
 * and account.report.expression records nested through one2many fields. Odoo
 * creates a parent record before its nested records and visits sibling fields
 * in document order (odoo/tools/convert.py:485-560), so the auto_sequence
 * counter (odoo/tools/convert.py:628, 662-666) is a pre-order walk: every
 * record of a model with a sequence field takes the next multiple of 10,
 * shared across models (report 10, columns 20-30, lines 40-190, second report
 * 200, ...). Expressions have no sequence field and do not advance it.
 *
 * hierarchy_level is the XML value when set; otherwise
 * _compute_hierarchy_level applies (account/models/account_report.py:469-475):
 * parent level + 3 when the parent is 0, + 2 otherwise, else 1.
 *
 * foldability is the XML value when set; otherwise _compute_foldability
 * (account_report.py:490-502) with no groupby in this data: children =>
 * always_unfolded, an aggregation/external expression => never_unfolded,
 * else always_unfolded.
 */
import { resolve } from 'node:path';

import { parseXml, type XmlNode } from './xml';

const SEQUENCE_MODELS = new Set(['account.report', 'account.report.column', 'account.report.line']);

interface CollectedRecord {
  readonly xmlid: string;
  readonly model: string;
  readonly sequence: number | null;
  readonly parentXmlid: string | null;
  readonly fields: Map<string, XmlNode>;
  readonly children: CollectedRecord[];
}

interface Counter {
  value: number;
}

function collectRecord(
  node: XmlNode,
  parentXmlid: string | null,
  counter: Counter,
  out: CollectedRecord[],
): CollectedRecord {
  const model = node.attrs['model'] ?? '';
  let sequence: number | null = null;
  if (SEQUENCE_MODELS.has(model)) {
    counter.value += 10;
    sequence = counter.value;
  }
  const record: CollectedRecord = {
    xmlid: node.attrs['id'] ?? '',
    model,
    sequence,
    parentXmlid,
    fields: new Map(),
    children: [],
  };
  out.push(record);
  for (const field of node.children.filter((child) => child.tag === 'field')) {
    record.fields.set(field.attrs['name'] ?? '', field);
    for (const child of field.children.filter((entry) => entry.tag === 'record')) {
      record.children.push(collectRecord(child, record.xmlid, counter, out));
    }
  }
  return record;
}

function fieldText(record: CollectedRecord, name: string): string | null {
  const node = record.fields.get(name);
  if (!node) return null;
  const text = node.text.trim();
  return text === '' ? null : text;
}

function fieldRef(record: CollectedRecord, name: string): string | null {
  return record.fields.get(name)?.attrs['ref'] ?? null;
}

function fieldEval(record: CollectedRecord, name: string): string | null {
  return record.fields.get(name)?.attrs['eval'] ?? null;
}

function translated(en: string | null): { en_US?: string } {
  return en ? { en_US: en } : {};
}

export interface EgGeneratedReportReferences {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

export interface EgGeneratedExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: EgGeneratedReportReferences;
}

export interface EgGeneratedLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: { en_US?: string };
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: string;
  readonly expressions: readonly EgGeneratedExpression[];
}

export interface EgGeneratedColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: { en_US?: string };
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface EgGeneratedReport {
  readonly xmlid: string;
  readonly name: { en_US?: string };
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly EgGeneratedColumn[];
  readonly lines: readonly EgGeneratedLine[];
}

export interface EgGeneratedReportBundle {
  readonly provenance: {
    readonly addon: string;
    readonly odooCommit: string;
    readonly source: string;
  };
  readonly counts: {
    readonly reports: number;
    readonly columns: number;
    readonly lines: number;
    readonly expressions: number;
  };
  readonly reports: readonly EgGeneratedReport[];
}

function referencesOf(engine: string, formula: string): EgGeneratedReportReferences {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  const accountCodes: string[] = [];
  if (engine === 'tax_tags') {
    tags.push(formula.replace(/^-+/, ''));
  } else if (engine === 'aggregation') {
    for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const lineCode = term.split('.')[0];
      if (lineCode && !lineCodes.includes(lineCode)) lineCodes.push(lineCode);
    }
  }
  return { tags, lineCodes, accountCodes };
}

function buildExpression(record: CollectedRecord): EgGeneratedExpression {
  const engine = fieldText(record, 'engine') ?? '';
  const formula = fieldText(record, 'formula') ?? '';
  return {
    xmlid: record.xmlid,
    label: fieldText(record, 'label') ?? '',
    engine,
    formula,
    subformula: fieldText(record, 'subformula'),
    dateScope: fieldText(record, 'date_scope') ?? 'strict_range',
    carryoverTarget: fieldText(record, 'carryover_target'),
    references: referencesOf(engine, formula),
  };
}

function buildLine(record: CollectedRecord, parent: EgGeneratedLine | null): EgGeneratedLine {
  const expressions = record.children
    .filter((child) => child.model === 'account.report.expression')
    .map(buildExpression);
  const explicitLevel = fieldText(record, 'hierarchy_level');
  const hierarchyLevel =
    explicitLevel !== null
      ? Number(explicitLevel)
      : parent
        ? parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2)
        : 1;
  const explicitFoldability = fieldText(record, 'foldability');
  const hasChildren = record.children.some((child) => child.model === 'account.report.line');
  const foldability =
    explicitFoldability ??
    (hasChildren
      ? 'always_unfolded'
      : expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')
        ? 'never_unfolded'
        : 'always_unfolded');
  return {
    xmlid: record.xmlid,
    code: fieldText(record, 'code'),
    name: translated(fieldText(record, 'name')),
    hierarchyLevel,
    parentXmlid: parent?.xmlid ?? null,
    sequence: record.sequence ?? 0,
    foldability,
    expressions,
  };
}

function buildLines(
  record: CollectedRecord,
  out: EgGeneratedLine[],
  parent: EgGeneratedLine | null,
): void {
  const line = buildLine(record, parent);
  out.push(line);
  for (const child of record.children.filter((entry) => entry.model === 'account.report.line')) {
    buildLines(child, out, line);
  }
}

function buildReport(record: CollectedRecord): EgGeneratedReport {
  const lines: EgGeneratedLine[] = [];
  for (const child of record.children.filter((entry) => entry.model === 'account.report.line')) {
    buildLines(child, lines, null);
  }
  const columns = record.children
    .filter((child) => child.model === 'account.report.column')
    .map((column) => ({
      xmlid: column.xmlid,
      sequence: column.sequence ?? 0,
      name: translated(fieldText(column, 'name')),
      expressionLabel: fieldText(column, 'expression_label') ?? '',
      figureType: fieldText(column, 'figure_type') ?? 'monetary',
    }));
  return {
    xmlid: record.xmlid,
    name: translated(fieldText(record, 'name')),
    countryRef: fieldRef(record, 'country_id'),
    rootReportRef: fieldRef(record, 'root_report_id'),
    allowForeignVat: fieldEval(record, 'allow_foreign_vat') === 'True',
    availabilityCondition: fieldText(record, 'availability_condition') ?? 'always',
    sequence: record.sequence ?? 0,
    columns,
    lines,
  };
}

export async function buildReportBundle(l10nDir: string): Promise<EgGeneratedReportBundle> {
  const source = await Bun.file(resolve(l10nDir, 'data/account_tax_report_data.xml')).text();
  const root = parseXml(source);
  const records: CollectedRecord[] = [];
  const counter: Counter = { value: 0 };
  for (const node of root.children.filter((child) => child.tag === 'record')) {
    collectRecord(node, null, counter, records);
  }
  const reports = records
    .filter((record) => record.model === 'account.report' && record.parentXmlid === null)
    .map(buildReport);
  const lines = reports.flatMap((report) => report.lines);
  return {
    provenance: {
      addon: 'l10n_eg',
      odooCommit: '67611077d3ee',
      source: 'data/account_tax_report_data.xml',
    },
    counts: {
      reports: reports.length,
      columns: reports.reduce((n, report) => n + report.columns.length, 0),
      lines: lines.length,
      expressions: lines.reduce((n, line) => n + line.expressions.length, 0),
    },
    reports,
  };
}
