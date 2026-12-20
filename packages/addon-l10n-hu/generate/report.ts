/**
 * One-off generator for the Hungary (l10n_hu) tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_hu/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-hu/generate/report.ts
 *
 * The XML declares <odoo auto_sequence="1">: every record receives the next
 * multiple of ten in depth-first document order, shared across models
 * (odoo/tools/convert.py:628). `sequence` reproduces that counter.
 * `foldability` reproduces account.report.line._compute_foldability
 * (addons/account/models/account_report.py:490-502) without groupby.
 * Formulas are whitespace-normalized (the XML wraps aggregation formulas
 * over several lines) but otherwise verbatim, signs included.
 *
 * After generating, run `bun fmt packages/addon-l10n-hu`: the emitted JSON is
 * checked by the repository formatter.
 */
import { resolve } from 'node:path';

import { type XmlNode, parseXml } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const xmlPath = resolve(odooOld, 'addons/l10n_hu/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const root = parseXml(await Bun.file(xmlPath).text());
const odoo = root.children.find((child) => child.tag === 'odoo');
if (!odoo) throw new Error('no <odoo> root');

function field(node: XmlNode, name: string): XmlNode | null {
  return node.children.find((child) => child.tag === 'field' && child.attrs.name === name) ?? null;
}

function fieldText(node: XmlNode, name: string): string {
  return field(node, name)?.text ?? '';
}

function fieldRef(node: XmlNode, name: string): string | null {
  return field(node, name)?.attrs.ref ?? null;
}

function fieldEval(node: XmlNode, name: string): boolean | null {
  const f = field(node, name);
  if (!f) return null;
  const raw = f.attrs.eval ?? f.text;
  if (raw === 'True' || raw === '1') return true;
  if (raw === 'False' || raw === '0') return false;
  return null;
}

function translated(node: XmlNode, base: string, lang: string): { en_US?: string; hu_HU?: string } {
  const out: { en_US?: string; hu_HU?: string } = {};
  const en = fieldText(node, base);
  const hu = fieldText(node, `${base}@${lang}`);
  if (en) out.en_US = en;
  if (hu) out.hu_HU = hu;
  return out;
}

function normalized(node: XmlNode, name: string): string | null {
  const text = fieldText(node, name);
  if (!text) return null;
  return text.replace(/\s+/g, ' ').trim();
}

interface ExpressionRow {
  xmlid: string;
  lineXmlid: string | null;
  label: string;
  engine: string;
  formula: string;
  sequence: number;
}

interface LineRow {
  xmlid: string;
  code: string | null;
  name: { en_US?: string; hu_HU?: string };
  hierarchyLevel: number;
  sequence: number;
  parentXmlid: string | null;
  aggregationFormula: string | null;
  foldability: string;
  childXmlids: string[];
  expressions: ExpressionRow[];
}

const lines: LineRow[] = [];
const expressions: ExpressionRow[] = [];
const columns: {
  xmlid: string;
  sequence: number;
  name: { en_US?: string; hu_HU?: string };
  expressionLabel: string;
}[] = [];
let report: Record<string, unknown> | null = null;
let sequence = 0;
const nextSequence = () => {
  sequence += 10;
  return sequence;
};

function walk(node: XmlNode, lineStack: string[]): void {
  for (const child of node.children) {
    if (child.tag !== 'record') {
      walk(child, lineStack);
      continue;
    }
    const seq = nextSequence();
    const model = child.attrs.model ?? '';
    const xmlid = child.attrs.id ?? '';
    if (model === 'account.report') {
      report = {
        xmlid,
        name: translated(child, 'name', 'hu'),
        rootReportXmlid: fieldRef(child, 'root_report_id'),
        countryXmlid: fieldRef(child, 'country_id'),
        allowForeignVat: fieldEval(child, 'allow_foreign_vat'),
        availabilityCondition: fieldText(child, 'availability_condition') || null,
        sequence: seq,
      };
    } else if (model === 'account.report.column') {
      columns.push({
        xmlid,
        sequence: seq,
        name: translated(child, 'name', 'hu'),
        expressionLabel: fieldText(child, 'expression_label'),
      });
    } else if (model === 'account.report.line') {
      const row: LineRow = {
        xmlid,
        code: fieldText(child, 'code') || null,
        name: translated(child, 'name', 'hu'),
        hierarchyLevel: Number(fieldText(child, 'hierarchy_level') || '0'),
        sequence: seq,
        parentXmlid: lineStack[lineStack.length - 1] ?? null,
        aggregationFormula: normalized(child, 'aggregation_formula'),
        foldability: 'always_unfolded',
        childXmlids: [],
        expressions: [],
      };
      lines.push(row);
      walk(child, [...lineStack, xmlid]);
      continue;
    } else if (model === 'account.report.expression') {
      expressions.push({
        xmlid,
        lineXmlid: lineStack[lineStack.length - 1] ?? null,
        label: fieldText(child, 'label'),
        engine: fieldText(child, 'engine'),
        formula: normalized(child, 'formula') ?? '',
        sequence: seq,
      });
    }
    walk(child, lineStack);
  }
}

walk(odoo, []);

if (!report) throw new Error('no account.report record');

const byXmlid = new Map(lines.map((line) => [line.xmlid, line]));
for (const line of lines) {
  if (line.parentXmlid) {
    const parent = byXmlid.get(line.parentXmlid);
    if (!parent) throw new Error(`dangling parent ${line.parentXmlid}`);
    parent.childXmlids.push(line.xmlid);
  }
}
for (const expression of expressions) {
  if (!expression.lineXmlid) throw new Error(`expression without line: ${expression.xmlid}`);
  const line = byXmlid.get(expression.lineXmlid);
  if (!line) throw new Error(`dangling expression line ${expression.lineXmlid}`);
  line.expressions.push(expression);
}
for (const line of lines) {
  const hasAggregation = line.expressions.some((e) => e.engine === 'aggregation');
  line.foldability = line.childXmlids.length
    ? 'always_unfolded'
    : hasAggregation
      ? 'never_unfolded'
      : 'always_unfolded';
}

const codes = new Set(lines.map((l) => l.code).filter((c): c is string => !!c));
const aggregationFormulas = [
  ...lines.map((line) => line.aggregationFormula),
  ...expressions.filter((e) => e.engine === 'aggregation').map((e) => e.formula),
].filter((formula): formula is string => !!formula);
for (const formula of aggregationFormulas) {
  for (const match of formula.matchAll(/([A-Z][A-Z0-9_]+)\./g)) {
    if (!codes.has(match[1] as string)) {
      throw new Error(`dangling aggregation reference ${match[1]}`);
    }
  }
}

const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
  taxTagExpressions: expressions.filter((e) => e.engine === 'tax_tags').length,
  aggregationExpressions: expressions.filter((e) => e.engine === 'aggregation').length,
};
const expected = {
  reports: 1,
  columns: 1,
  lines: 31,
  expressions: 41,
  taxTagExpressions: 39,
  aggregationExpressions: 2,
};
for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_hu',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
    autoSequence: true,
  },
  counts,
  report,
  columns,
  lines,
  expressions,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
