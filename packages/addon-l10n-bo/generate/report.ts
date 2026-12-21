/**
 * One-off generator for the Bolivia (l10n_bo) tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_bo tax report XML and
 * emits lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-bo/generate/report.ts
 *
 * ODOO_OLD defaults to the sibling checkout at <repo>/../odoo-old.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_bo/data/account_tax_report_data.xml
 *
 * The XML sets no sequence: `sequence` reproduces Odoo's XML-loader
 * auto_sequence counter (10, 20, ... shared across every record of a model
 * having a sequence field; odoo/tools/convert.py:628, :662-664). `foldability`
 * reproduces _compute_foldability (account_report.py:490-502): children =>
 * always_unfolded, else aggregation/external => never_unfolded, else
 * always_unfolded. `references` records what each verbatim formula reads:
 * tax_tags formulas name a tax tag (optional leading '-' and whitespace
 * normalized), aggregation formulas are sums of line_code.expression_label
 * terms, and account_codes formulas name account code prefixes (none here).
 *
 * The generator asserts every expected count and fails loudly on drift.
 * The emitted JSON is deployment data: run `bun fmt` on it after regenerating
 * so the checked-in file stays formatted.
 */
import { resolve } from 'node:path';

import { childElements, parseXml, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOld, 'addons/l10n_bo/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

interface RecordNode {
  readonly element: XmlElement;
  readonly id: string;
  readonly model: string;
  readonly parentId: string | null;
}

function collectRecords(element: XmlElement, parentId: string | null, out: RecordNode[]): void {
  for (const child of element.children) {
    if (child.name === 'record') {
      const node: RecordNode = {
        element: child,
        id: child.attrs['id'] ?? '',
        model: child.attrs['model'] ?? '',
        parentId,
      };
      out.push(node);
      collectRecords(child, node.id, out);
    } else {
      collectRecords(child, parentId, out);
    }
  }
}

function fieldElement(record: XmlElement, name: string): XmlElement | null {
  return childElements(record, 'field').find((field) => field.attrs['name'] === name) ?? null;
}

function fieldText(record: XmlElement, name: string): string | null {
  const field = fieldElement(record, name);
  if (!field) return null;
  const text = field.text.trim();
  return text === '' ? null : text;
}

function fieldEval(record: XmlElement, name: string): string | null {
  return fieldElement(record, name)?.attrs['eval'] ?? null;
}

/** A many2one field's xmlid: the `ref` attribute (the BO XML uses ref, not text). */
function fieldRef(record: XmlElement, name: string): string | null {
  const field = fieldElement(record, name);
  if (!field) return null;
  return field.attrs['ref'] ?? fieldText(record, name);
}

function fieldBool(record: XmlElement, name: string): boolean | null {
  const value = fieldEval(record, name) ?? fieldText(record, name);
  if (value === null) return null;
  if (value === 'True' || value === '1' || value === 'true') return true;
  if (value === 'False' || value === '0' || value === 'false') return false;
  return null;
}

function fieldInt(record: XmlElement, name: string): number | null {
  const value = fieldEval(record, name) ?? fieldText(record, name);
  if (value === null) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function translatedName(record: XmlElement): { en_US?: string; es_419?: string } {
  const out: { en_US?: string; es_419?: string } = {};
  const en = fieldText(record, 'name');
  const es = fieldText(record, 'name@es_419');
  if (en) out.en_US = en;
  if (es) out.es_419 = es;
  return out;
}

interface References {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

const AGGREGATION_TERM = /([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)/g;

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function referencesOf(engine: string, formula: string): References {
  if (engine === 'tax_tags') {
    const tag = formula.trim().replace(/\s+/g, ' ').replace(/^-/, '').trim();
    return { tags: tag ? [tag] : [], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    const lineCodes = unique([...formula.matchAll(AGGREGATION_TERM)].map((m) => m[1] as string));
    return { tags: [], lineCodes, accountCodes: [] };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

const source = await Bun.file(sourceFile).text();
const document = parseXml(source);
const records: RecordNode[] = [];
collectRecords(document, null, records);

// Odoo's XML loader auto_sequence counter, shared by every record of a model
// with a sequence field, in document order.
const sequenceByRecord = new Map<string, number>();
let sequence = 10;
for (const record of records) {
  if (
    record.model === 'account.report' ||
    record.model === 'account.report.column' ||
    record.model === 'account.report.line'
  ) {
    sequenceByRecord.set(record.id, sequence);
    sequence += 10;
  }
}

const reportRecord = records.find((record) => record.model === 'account.report');
if (!reportRecord) throw new Error('no account.report record in the source');

const lineRecordIds = new Set(
  records.filter((record) => record.model === 'account.report.line').map((record) => record.id),
);
const parentLineIds = new Set(
  records
    .filter(
      (record) =>
        record.model === 'account.report.line' &&
        record.parentId !== null &&
        lineRecordIds.has(record.parentId),
    )
    .map((record) => record.parentId as string),
);

const expressionsByLine = new Map<string, RecordNode[]>();
for (const record of records) {
  if (record.model !== 'account.report.expression' || !record.parentId) continue;
  const list = expressionsByLine.get(record.parentId) ?? [];
  list.push(record);
  expressionsByLine.set(record.parentId, list);
}

const columns = records
  .filter((record) => record.model === 'account.report.column')
  .map((record) => ({
    xmlid: record.id,
    sequence: sequenceByRecord.get(record.id) ?? 0,
    name: translatedName(record.element),
    expressionLabel: fieldText(record.element, 'expression_label') ?? '',
    figureType: fieldText(record.element, 'figure_type') ?? '',
  }));

const lines = records
  .filter((record) => record.model === 'account.report.line')
  .map((record) => {
    const expressions = (expressionsByLine.get(record.id) ?? []).map((expression) => {
      const element = expression.element;
      const engine = fieldText(element, 'engine') ?? '';
      const formula = fieldText(element, 'formula') ?? '';
      const auditable = fieldBool(element, 'auditable');
      return {
        xmlid: expression.id,
        label: fieldText(element, 'label') ?? '',
        engine,
        formula,
        subformula: fieldText(element, 'subformula'),
        // _compute_auditable is true for these engines and the field is
        // readonly=False, so an explicit XML False wins (all 70 are False).
        auditable: auditable ?? true,
        references: referencesOf(engine, formula),
      };
    });
    const hasChildren = parentLineIds.has(record.id);
    const aggregates = expressions.some(
      (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
    );
    return {
      xmlid: record.id,
      code: fieldText(record.element, 'code') ?? '',
      name: translatedName(record.element),
      parentXmlid:
        record.parentId !== null && lineRecordIds.has(record.parentId) ? record.parentId : null,
      sequence: sequenceByRecord.get(record.id) ?? 0,
      // The XML only sets hierarchy_level on the root line; Odoo computes the
      // rest from the parent chain (account_report.py:468-475).
      hierarchyLevel: fieldInt(record.element, 'hierarchy_level'),
      foldability: hasChildren
        ? 'always_unfolded'
        : aggregates
          ? 'never_unfolded'
          : 'always_unfolded',
      expressions,
    };
  });

const allExpressions = lines.flatMap((line) => line.expressions);
const counts = {
  columns: columns.length,
  lines: lines.length,
  expressions: allExpressions.length,
  taxTagsExpressions: allExpressions.filter((e) => e.engine === 'tax_tags').length,
  aggregationExpressions: allExpressions.filter((e) => e.engine === 'aggregation').length,
  externalExpressions: allExpressions.filter((e) => e.engine === 'external').length,
  otherEngineExpressions: allExpressions.filter(
    (e) => !['tax_tags', 'aggregation', 'external'].includes(e.engine),
  ).length,
  auditableFalse: allExpressions.filter((e) => !e.auditable).length,
  subformulas: allExpressions.filter((e) => e.subformula !== null).length,
  linesWithChildren: parentLineIds.size,
  rootLines: lines.filter((line) => line.parentXmlid === null).length,
  linesWithExpressions: lines.filter((line) => line.expressions.length > 0).length,
  referencedTags: new Set(allExpressions.flatMap((e) => e.references.tags)).size,
  referencedLineCodes: new Set(allExpressions.flatMap((e) => e.references.lineCodes)).size,
};

// Filled after the first audited run; see lib/report.ts provenance.
const expected: Partial<Record<keyof typeof counts, number>> = {};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Every line code is unique and every aggregation reference resolves.
const lineCodes = new Set(lines.map((line) => line.code));
if (lineCodes.size !== lines.length) throw new Error('duplicate report line code');
for (const expression of allExpressions) {
  for (const code of expression.references.lineCodes) {
    if (!lineCodes.has(code)) {
      throw new Error(`dangling aggregation reference: ${expression.xmlid} -> ${code}`);
    }
  }
}

const report = {
  xmlid: reportRecord.id,
  name: translatedName(reportRecord.element),
  countryRef: fieldRef(reportRecord.element, 'country_id'),
  rootReportRef: fieldRef(reportRecord.element, 'root_report_id'),
  availabilityCondition: fieldText(reportRecord.element, 'availability_condition'),
  allowForeignVat: fieldBool(reportRecord.element, 'allow_foreign_vat'),
  sequence: sequenceByRecord.get(reportRecord.id) ?? 0,
  columns,
  lines,
};

const bundle = {
  provenance: {
    module: 'l10n_bo',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  report,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
