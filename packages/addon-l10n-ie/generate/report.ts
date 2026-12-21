/**
 * One-off generator for the Ireland (l10n_ie) tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_ie/data/tax_report-ie.xml and emits lib/report-bundle.json.
 * Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-ie/generate/report.ts
 *
 * The XML root is <odoo> without auto_sequence, so no record gets a
 * sequence from the loader (odoo/tools/convert.py:628); every sequence is
 * null and the model default applies. hierarchy_level reproduces
 * account.report.line._compute_hierarchy_level
 * (addons/account/models/account_report.py:468-475): 1 at top level.
 * foldability reproduces account.report.line._compute_foldability
 * (account_report.py:490-502) with no groupby in this report.
 * Formulas are whitespace-normalized but otherwise verbatim, signs
 * included. Each expression records the tax tag names and report line
 * codes its formula reads.
 *
 * After generating, run `bun fmt packages/addon-l10n-ie`.
 */
import { resolve } from 'node:path';

import { type XmlNode, parseXml } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const xmlPath = resolve(odooOld, 'addons/l10n_ie/data/tax_report-ie.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const parsed = parseXml(await Bun.file(xmlPath).text());
const odoo = parsed.children.find((child) => child.tag === 'odoo');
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
  const nodeField = field(node, name);
  if (!nodeField) return null;
  const raw = nodeField.attrs.eval ?? nodeField.text;
  if (raw === 'True' || raw === '1') return true;
  if (raw === 'False' || raw === '0') return false;
  return null;
}

function translated(node: XmlNode, name: string): { en_US?: string } {
  const en = fieldText(node, name);
  return en ? { en_US: en } : {};
}

function normalized(node: XmlNode, name: string): string | null {
  const text = fieldText(node, name);
  if (!text) return null;
  return text.replace(/\s+/g, ' ').trim();
}

interface ExpressionRow {
  xmlid: string;
  lineXmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  sequence: number | null;
  references: { taxTags: string[]; lineCodes: string[] };
}

interface LineRow {
  xmlid: string;
  code: string | null;
  name: { en_US?: string };
  hierarchyLevel: number;
  sequence: number | null;
  parentXmlid: string | null;
  foldability: string;
  childXmlids: string[];
  expressions: ExpressionRow[];
}

const lines: LineRow[] = [];
const expressions: ExpressionRow[] = [];
const columns: {
  xmlid: string;
  sequence: number | null;
  name: { en_US?: string };
  expressionLabel: string;
}[] = [];
let report: Record<string, unknown> | null = null;

function walk(node: XmlNode, lineStack: string[]): void {
  for (const child of node.children) {
    if (child.tag !== 'record') {
      walk(child, lineStack);
      continue;
    }
    const model = child.attrs.model ?? '';
    const xmlid = child.attrs.id ?? '';
    if (model === 'account.report') {
      report = {
        xmlid,
        name: translated(child, 'name'),
        rootReportXmlid: fieldRef(child, 'root_report_id'),
        countryXmlid: fieldRef(child, 'country_id'),
        allowForeignVat: fieldEval(child, 'allow_foreign_vat'),
        availabilityCondition: fieldText(child, 'availability_condition') || null,
        sequence: null,
      };
    } else if (model === 'account.report.column') {
      columns.push({
        xmlid,
        sequence: null,
        name: translated(child, 'name'),
        expressionLabel: fieldText(child, 'expression_label'),
      });
    } else if (model === 'account.report.line') {
      const parentXmlid = lineStack[lineStack.length - 1] ?? null;
      const parent = lines.find((line) => line.xmlid === parentXmlid) ?? null;
      const hierarchyLevel = parent
        ? parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2)
        : 1;
      const row: LineRow = {
        xmlid,
        code: fieldText(child, 'code') || null,
        name: translated(child, 'name'),
        hierarchyLevel,
        sequence: null,
        parentXmlid,
        foldability: 'always_unfolded',
        childXmlids: [],
        expressions: [],
      };
      lines.push(row);
      walk(child, [...lineStack, xmlid]);
      continue;
    } else if (model === 'account.report.expression') {
      const lineXmlid = lineStack[lineStack.length - 1];
      if (!lineXmlid) throw new Error(`expression without line: ${xmlid}`);
      expressions.push({
        xmlid,
        lineXmlid,
        label: fieldText(child, 'label'),
        engine: fieldText(child, 'engine'),
        formula: normalized(child, 'formula') ?? '',
        subformula: normalized(child, 'subformula'),
        sequence: null,
        references: { taxTags: [], lineCodes: [] },
      });
    }
    walk(child, lineStack);
  }
}

walk(odoo, []);

if (!report) throw new Error('no account.report record');

const lineByXmlid = new Map(lines.map((line) => [line.xmlid, line]));
const knownCodes = new Set(lines.map((line) => line.code).filter((code): code is string => !!code));
for (const line of lines) {
  if (line.parentXmlid) {
    const parent = lineByXmlid.get(line.parentXmlid);
    if (!parent) throw new Error(`dangling parent ${line.parentXmlid}`);
    parent.childXmlids.push(line.xmlid);
  }
}
for (const expression of expressions) {
  const line = lineByXmlid.get(expression.lineXmlid);
  if (!line) throw new Error(`dangling expression line ${expression.lineXmlid}`);
  line.expressions.push(expression);
  if (expression.engine === 'tax_tags') {
    expression.references.taxTags = [
      ...new Set(
        expression.formula
          .split(/[\s+-]+/)
          .map((token) => token.trim())
          .filter((token) => token !== ''),
      ),
    ];
  }
  if (expression.engine === 'aggregation') {
    const codes = new Set<string>();
    for (const match of expression.formula.matchAll(/([A-Za-z][A-Za-z0-9_]*)\./g)) {
      const code = match[1] as string;
      if (!knownCodes.has(code)) throw new Error(`dangling aggregation reference ${code}`);
      codes.add(code);
    }
    expression.references.lineCodes = [...codes];
  }
}
for (const line of lines) {
  const hasAggregation = line.expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  line.foldability = line.childXmlids.length
    ? 'always_unfolded'
    : hasAggregation
      ? 'never_unfolded'
      : 'always_unfolded';
}

const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
  taxTagExpressions: expressions.filter((expression) => expression.engine === 'tax_tags').length,
  aggregationExpressions: expressions.filter((expression) => expression.engine === 'aggregation')
    .length,
};
const expected = {
  reports: 1,
  columns: 1,
  lines: 9,
  expressions: 11,
  taxTagExpressions: 8,
  aggregationExpressions: 3,
};
for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_ie',
    odooCommit: '67611077d3ee',
    source: 'data/tax_report-ie.xml',
    autoSequence: false,
  },
  counts,
  report,
  columns,
  lines,
  expressions,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
