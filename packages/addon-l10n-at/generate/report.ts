/**
 * One-off generator for the Austrian U1/U30 tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_at/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-at/generate/report.ts
 *
 * Sequence mirrors the XML loader's auto_sequence counter
 * (odoo/tools/convert.py:628,662-666): one counter per document, +10 for every
 * record of a model with a sequence field that does not set one, in creation
 * order (parent before its nested records, fields in document order).
 * hierarchy_level mirrors _compute_hierarchy_level
 * (account/models/account_report.py:469-477): explicit XML values win,
 * otherwise 1 for a root line and parent + (3 if parent is 0 else 2).
 * Foldability is _compute_foldability's result on the complete data
 * (account_report.py:489-502); note the declared dependency is create_date, so
 * the stored value at XML-load time is a documented unknown.
 */
import { resolve } from 'node:path';

import { childElements, elementsNamed, parseXml, textOf, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOld, 'addons/l10n_at/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

interface XmlField {
  name: string;
  text: string;
  ref: string | null;
  eval: string | null;
  records: XmlRecord[];
}

interface XmlRecord {
  xmlid: string;
  model: string;
  fields: XmlField[];
}

function recordFrom(el: XmlElement): XmlRecord {
  const fields: XmlField[] = [];
  for (const field of elementsNamed(el, 'field')) {
    fields.push({
      name: field.attrs['name'] ?? '',
      text: textOf(field),
      ref: field.attrs['ref'] ?? null,
      eval: field.attrs['eval'] ?? null,
      records: elementsNamed(field, 'record').map(recordFrom),
    });
  }
  return { xmlid: el.attrs['id'] ?? '', model: el.attrs['model'] ?? '', fields };
}

function fieldOf(record: XmlRecord, name: string): XmlField | undefined {
  return record.fields.find((f) => f.name === name);
}

function textField(record: XmlRecord, name: string): string {
  const field = fieldOf(record, name);
  if (!field) return '';
  if (field.eval !== null) {
    if (field.eval === 'True') return 'true';
    if (field.eval === 'False') return 'false';
    return field.eval;
  }
  return field.text;
}

function translatedField(record: XmlRecord, name: string): { en_US?: string; de?: string } {
  const text: { en_US?: string; de?: string } = {};
  const base = textField(record, name);
  const de = textField(record, `${name}@de`);
  if (base) text.en_US = base;
  if (de) text.de = de;
  return text;
}

function numberField(record: XmlRecord, name: string): number | null {
  const raw = textField(record, name);
  return raw === '' ? null : Number(raw);
}

const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.line',
  'account.report.column',
]);

interface ReportNode {
  record: XmlRecord;
  sequence: number | null;
  parentLineXmlid: string | null;
  hierarchyLevel: number | null;
  children: ReportNode[];
}

let sequenceCounter = 0;

function nextSequence(): number {
  sequenceCounter += 10;
  return sequenceCounter;
}

function buildNode(record: XmlRecord, parent: ReportNode | null): ReportNode {
  let sequence: number | null = null;
  if (SEQUENCED_MODELS.has(record.model)) {
    const explicit = fieldOf(record, 'sequence') ? textField(record, 'sequence') : '';
    sequence = explicit !== '' ? Number(explicit) : nextSequence();
  }
  let hierarchyLevel: number | null = null;
  if (record.model === 'account.report.line') {
    const explicitLevel = numberField(record, 'hierarchy_level');
    if (explicitLevel !== null) hierarchyLevel = explicitLevel;
    else if (parent && parent.record.model === 'account.report.line') {
      const parentLevel = parent.hierarchyLevel ?? 1;
      hierarchyLevel = parentLevel + (parentLevel === 0 ? 3 : 2);
    } else hierarchyLevel = 1;
  }
  const node: ReportNode = {
    record,
    sequence,
    parentLineXmlid:
      parent && parent.record.model === 'account.report.line' ? parent.record.xmlid : null,
    hierarchyLevel,
    children: [],
  };
  for (const field of record.fields) {
    for (const child of field.records) node.children.push(buildNode(child, node));
  }
  return node;
}

/** Tax tag name Odoo creates from a formula: normalized, leading '-' dropped. */
function taxTagName(formula: string): string {
  return formula.trim().replace(/\s+/g, ' ').replace(/^-/, '');
}

function lineCodeRefs(formula: string): string[] {
  const seen = new Set<string>();
  const refs: string[] = [];
  for (const match of formula.matchAll(/\b([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)\b/g)) {
    const code = match[1] as string;
    if (!seen.has(code)) {
      seen.add(code);
      refs.push(code);
    }
  }
  return refs;
}

const xmlRoot = parseXml(await Bun.file(sourceFile).text());
const document = childElements(xmlRoot)[0];
if (!document) throw new Error('empty XML document');
const topRecords = elementsNamed(document, 'record');
if (topRecords.length !== 1) throw new Error(`expected one top record, got ${topRecords.length}`);
const reportRecord = recordFrom(topRecords[0] as XmlElement);
if (reportRecord.model !== 'account.report') throw new Error('top record is not an account.report');
const tree = buildNode(reportRecord, null);

const flat: ReportNode[] = [];
const visit = (node: ReportNode): void => {
  flat.push(node);
  for (const child of node.children) visit(child);
};
visit(tree);

const columns = flat
  .filter((n) => n.record.model === 'account.report.column')
  .map((n) => ({
    xmlid: n.record.xmlid,
    sequence: n.sequence,
    name: translatedField(n.record, 'name'),
    expressionLabel: textField(n.record, 'expression_label'),
  }));

const lines = flat
  .filter((n) => n.record.model === 'account.report.line')
  .map((n) => {
    const expressions = n.children
      .filter((c) => c.record.model === 'account.report.expression')
      .map((c) => {
        const engine = textField(c.record, 'engine');
        const formula = textField(c.record, 'formula');
        return {
          xmlid: c.record.xmlid,
          label: textField(c.record, 'label'),
          engine,
          formula,
          subformula: null,
          dateScope: 'strict_range',
          carryoverTarget: null,
          references: {
            tags: engine === 'tax_tags' ? [taxTagName(formula)] : [],
            lineCodes: engine === 'aggregation' ? lineCodeRefs(formula) : [],
            accountCodes: [],
          },
        };
      });
    const aggregation = textField(n.record, 'aggregation_formula');
    return {
      xmlid: n.record.xmlid,
      code: textField(n.record, 'code') || null,
      name: translatedField(n.record, 'name'),
      hierarchyLevel: n.hierarchyLevel,
      parentXmlid: n.parentLineXmlid,
      sequence: n.sequence,
      foldability: n.children.some((c) => c.record.model === 'account.report.line')
        ? 'always_unfolded'
        : expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')
          ? 'never_unfolded'
          : 'always_unfolded',
      aggregationFormula: aggregation || null,
      expressions,
    };
  });

const lineCodes = new Set(lines.map((l) => l.code).filter((c): c is string => c !== null));
for (const line of lines) {
  for (const expression of line.expressions) {
    for (const code of expression.references.lineCodes) {
      if (!lineCodes.has(code))
        throw new Error(`dangling aggregation line code: ${expression.xmlid} -> ${code}`);
    }
  }
}

const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  expressions: lines.reduce((n, l) => n + l.expressions.length, 0),
  taxTagsExpressions: lines.reduce(
    (n, l) => n + l.expressions.filter((e) => e.engine === 'tax_tags').length,
    0,
  ),
  aggregationExpressions: lines.reduce(
    (n, l) => n + l.expressions.filter((e) => e.engine === 'aggregation').length,
    0,
  ),
  referencedLineCodes: new Set(
    lines.flatMap((l) => l.expressions.flatMap((e) => e.references.lineCodes)),
  ).size,
  taxTagNames: new Set(lines.flatMap((l) => l.expressions.flatMap((e) => e.references.tags))).size,
};

const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 2,
  lines: 63,
  expressions: 72,
  taxTagsExpressions: 61,
  aggregationExpressions: 11,
  referencedLineCodes: 34,
  taxTagNames: 61,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (expected[key] !== -1 && counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const report = {
  xmlid: reportRecord.xmlid,
  name: translatedField(reportRecord, 'name'),
  countryRef: fieldOf(reportRecord, 'country_id')?.ref ?? null,
  rootReportRef: fieldOf(reportRecord, 'root_report_id')?.ref ?? null,
  sequence: tree.sequence,
  allowForeignVat: textField(reportRecord, 'allow_foreign_vat') === 'true',
  availabilityCondition: textField(reportRecord, 'availability_condition') || null,
  columns,
  lines,
};

await Bun.write(outFile, `${JSON.stringify({ counts, report }, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
