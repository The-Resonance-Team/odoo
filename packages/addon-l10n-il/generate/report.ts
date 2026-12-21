/**
 * One-off generator for the Israel (l10n_il) VAT report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_il/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_PATH=/path/to/odoo-old bun run packages/addon-l10n-il/generate/report.ts
 *
 * ODOO_OLD_PATH defaults to <repo>/../odoo-old. The emitted JSON is
 * deployment data; run `bun fmt` on it after regenerating.
 *
 * Semantics reproduced from the Odoo loaders:
 * - sequence: the XML root sets auto_sequence="1". Odoo's XML converter gives
 *   each record of a model having a sequence field, and not setting one, the
 *   next multiple of 10 in document order (odoo/tools/convert.py:472-475,
 *   628, 661-666). Nested records are created after their parent, in field
 *   order (odoo/tools/convert.py:492-495).
 * - hierarchy_level: account.report.line._compute_hierarchy_level
 *   (addons/account/models/account_report.py:468-475). The XML sets 0 on some
 *   lines; a stored computed field keeps an explicitly provided value.
 * - foldability: _compute_foldability (account_report.py:490-502) on the
 *   final line tree (no groupby in this report).
 * - the aggregation_formula shortcut creates a 'balance' aggregation
 *   expression through its inverse (account_report.py:581-584, 605-607).
 */
import { resolve } from 'node:path';

import { parseXml, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_PATH ?? resolve(repoRoot, '../odoo-old');
const sourcePath = resolve(odooOld, 'addons/l10n_il/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

/** Models of this file that have a sequence field. */
const SEQUENCE_MODELS = new Set(['account.report', 'account.report.column', 'account.report.line']);

interface FieldNode {
  readonly name: string;
  readonly text: string;
  readonly ref: string | null;
  readonly evalValue: string | null;
  readonly records: readonly RecordNode[];
}

interface RecordNode {
  readonly xmlid: string;
  readonly model: string;
  readonly sequence: number | null;
  readonly fields: readonly FieldNode[];
}

let counter = 0;
const nextSequence = (): number => (counter += 10);

function readRecord(el: XmlElement): RecordNode {
  const model = el.attrs['model'] ?? '';
  const fieldEls = el.children.filter((child) => child.tag === 'field');
  const explicit = fieldEls.find((child) => child.attrs['name'] === 'sequence');
  const sequence = SEQUENCE_MODELS.has(model)
    ? explicit
      ? Number(explicit.text.trim() || '0')
      : nextSequence()
    : null;
  const fields: FieldNode[] = fieldEls.map((child) => ({
    name: child.attrs['name'] ?? '',
    text: child.text.trim(),
    ref: child.attrs['ref'] ?? null,
    evalValue: child.attrs['eval'] ?? null,
    records: child.children.filter((x) => x.tag === 'record').map(readRecord),
  }));
  return { xmlid: el.attrs['id'] ?? '', model, sequence, fields };
}

const field = (rec: RecordNode, name: string): FieldNode | undefined =>
  rec.fields.find((f) => f.name === name);
const text = (rec: RecordNode, name: string): string => field(rec, name)?.text ?? '';
const childrenOf = (rec: RecordNode, name: string): readonly RecordNode[] =>
  field(rec, name)?.records ?? [];

function aggregationLineCodes(formula: string): string[] {
  const terms = formula.replace(/[\s()]/g, '').split(/[-+/*]/);
  const codes: string[] = [];
  for (const term of terms) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const code = term.split('.')[0] as string;
    if (!codes.includes(code)) codes.push(code);
  }
  return codes;
}

function taxTagName(formula: string): string {
  return formula.trim().replace(/^-/, '');
}

interface GeneratedExpression {
  readonly xmlid: string | null;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly origin: 'xml' | 'aggregation_formula';
  readonly references: {
    readonly tags: readonly string[];
    readonly lineCodes: readonly string[];
  };
}

interface GeneratedLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: { readonly en_US?: string; readonly he_IL?: string };
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number | null;
  readonly foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  readonly expressions: readonly GeneratedExpression[];
}

const document = parseXml(await Bun.file(sourcePath).text());
const odoo = document.children.find((child) => child.tag === 'odoo');
if (!odoo) throw new Error('no <odoo> root');
if (odoo.attrs['auto_sequence'] !== '1')
  throw new Error('the report XML no longer sets auto_sequence="1"');

const topRecords = odoo.children.filter((child) => child.tag === 'record').map(readRecord);
const report = topRecords.find((rec) => rec.model === 'account.report');
if (!report) throw new Error('no account.report record');

const sourceLines: {
  rec: RecordNode;
  parentXmlid: string | null;
  explicitLevel: number | null;
}[] = [];
const collect = (rec: RecordNode, parentXmlid: string | null): void => {
  const level = text(rec, 'hierarchy_level');
  sourceLines.push({ rec, parentXmlid, explicitLevel: level === '' ? null : Number(level) });
  for (const child of childrenOf(rec, 'children_ids')) collect(child, rec.xmlid);
};
for (const line of childrenOf(report, 'line_ids')) collect(line, null);

const byXmlid = new Map(sourceLines.map((row) => [row.rec.xmlid, row]));
const childrenByParent = new Map<string, string[]>();
for (const row of sourceLines) {
  if (row.parentXmlid === null) continue;
  const list = childrenByParent.get(row.parentXmlid) ?? [];
  list.push(row.rec.xmlid);
  childrenByParent.set(row.parentXmlid, list);
}

const levelOf = (xmlid: string): number => {
  const row = byXmlid.get(xmlid);
  if (!row) throw new Error(`unknown line ${xmlid}`);
  if (row.explicitLevel !== null) return row.explicitLevel;
  if (row.parentXmlid === null) return 1;
  const parentLevel = levelOf(row.parentXmlid);
  return parentLevel + (parentLevel === 0 ? 3 : 2);
};

const lines: GeneratedLine[] = sourceLines.map((row) => {
  const expressions: GeneratedExpression[] = childrenOf(row.rec, 'expression_ids').map((rec) => {
    const engine = text(rec, 'engine');
    const formula = text(rec, 'formula');
    return {
      xmlid: rec.xmlid,
      label: text(rec, 'label'),
      engine,
      formula,
      origin: 'xml',
      references: {
        tags: engine === 'tax_tags' ? [taxTagName(formula)] : [],
        lineCodes: engine === 'aggregation' ? aggregationLineCodes(formula) : [],
      },
    };
  });
  const aggregationFormula = text(row.rec, 'aggregation_formula');
  if (aggregationFormula) {
    expressions.push({
      xmlid: null,
      label: 'balance',
      engine: 'aggregation',
      formula: aggregationFormula,
      origin: 'aggregation_formula',
      references: { tags: [], lineCodes: aggregationLineCodes(aggregationFormula) },
    });
  }
  const hasChildren = (childrenByParent.get(row.rec.xmlid) ?? []).length > 0;
  const aggregates = expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external');
  return {
    xmlid: row.rec.xmlid,
    code: text(row.rec, 'code'),
    name: { en_US: text(row.rec, 'name'), he_IL: text(row.rec, 'name@he_IL') },
    hierarchyLevel: levelOf(row.rec.xmlid),
    parentXmlid: row.parentXmlid,
    sequence: row.rec.sequence,
    foldability: hasChildren
      ? 'always_unfolded'
      : aggregates
        ? 'never_unfolded'
        : 'always_unfolded',
    expressions,
  };
});

const columns = childrenOf(report, 'column_ids').map((rec) => ({
  xmlid: rec.xmlid,
  name: { en_US: text(rec, 'name') },
  expressionLabel: text(rec, 'expression_label'),
  // The XML sets no figure_type: Odoo's column default is 'monetary'.
  figureType: 'monetary',
  sequence: rec.sequence,
}));

const reportBundle = {
  provenance: {
    odooCommit: '67611077d3ee',
    source: 'addons/l10n_il/data/account_tax_report_data.xml',
  },
  report: {
    xmlid: report.xmlid,
    name: { en_US: text(report, 'name') },
    countryRef: field(report, 'country_id')?.ref ?? null,
    rootReportRef: field(report, 'root_report_id')?.ref ?? null,
    allowForeignVat: field(report, 'allow_foreign_vat')?.evalValue === 'True',
    availabilityCondition: text(report, 'availability_condition'),
    sequence: report.sequence,
    columns,
    lines,
  },
};

const expectedLines = 16;
const expectedExpressions = 18;
const allExpressions = lines.flatMap((line) => line.expressions);
const lineCodes = new Set(lines.map((line) => line.code).filter((code) => code !== ''));
const drift: string[] = [];
if (columns.length !== 1) drift.push(`columns = ${columns.length}`);
if (lines.length !== expectedLines) drift.push(`lines = ${lines.length}`);
if (allExpressions.length !== expectedExpressions)
  drift.push(`expressions = ${allExpressions.length}`);
if (lines.map((line) => line.sequence).join(',') !== lines.map((_, i) => 30 + i * 10).join(',')) {
  drift.push('line sequences are not 30, 40, ...');
}
for (const line of lines) {
  for (const expression of line.expressions) {
    for (const code of expression.references.lineCodes) {
      if (!lineCodes.has(code)) drift.push(`${line.xmlid} references unknown line ${code}`);
    }
  }
}
if (drift.length > 0) throw new Error(`report drift: ${drift.join('; ')}`);

await Bun.write(outFile, `${JSON.stringify(reportBundle, null, 2)}\n`);
process.stdout.write(
  `wrote ${outFile}\n${JSON.stringify(
    {
      columns: columns.length,
      lines: lines.length,
      expressions: allExpressions.length,
      xmlExpressions: allExpressions.filter((e) => e.origin === 'xml').length,
      aggregationShortcuts: allExpressions.filter((e) => e.origin === 'aggregation_formula').length,
    },
    null,
    2,
  )}\n`,
);
