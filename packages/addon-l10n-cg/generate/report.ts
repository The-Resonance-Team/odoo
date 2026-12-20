/**
 * One-off generator for the Congo (l10n_cg) VAT report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_cg/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root with the odoo-old
 * checkout path when it is not a sibling of this repository:
 *
 *   bun run packages/addon-l10n-cg/generate/report.ts /path/to/odoo-old
 *
 * The XML root has no auto_sequence attribute, so Odoo's XML loader assigns no
 * sequence and every record keeps the Integer default 0
 * (odoo/tools/convert.py:628, :661-664). hierarchy_level is precomputed for
 * lines that set it, and computed for the others from the parent
 * (addons/account/models/account_report.py:469-477, odoo/orm/models.py:
 * 4303-4320). foldability is _compute_foldability
 * (account_report.py:490-502); this XML sets no groupby. Expressions keep
 * Odoo's strict_range date scope unless the XML says otherwise
 * (account_report.py:694-705).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import {
  boolOf,
  findRecord,
  integerOf,
  refOf,
  textOfField,
  textOrNull,
  translated,
  type RecordNode,
  type TranslatedText,
} from './records';
import { parseXml } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.argv[2] ?? process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooRoot, 'addons/l10n_cg/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

interface References {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

interface Expression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: References;
}

interface Line {
  readonly xmlid: string;
  readonly code: string;
  readonly name: TranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: string;
  readonly expressions: readonly Expression[];
}

function referencesOf(engine: string, formula: string): References {
  if (engine === 'tax_tags') {
    const tag = formula.trim().replace(/^-/, '').trim();
    return { tags: tag ? [tag] : [], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    const codes = [...formula.matchAll(/([A-Za-z0-9_]+)\.[A-Za-z0-9_]+/g)].map(
      (match) => match[1] as string,
    );
    return { tags: [], lineCodes: [...new Set(codes)], accountCodes: [] };
  }
  // text and external formulas are literal strings.
  return { tags: [], lineCodes: [], accountCodes: [] };
}

function expressionOf(node: RecordNode): Expression {
  const label = textOfField(node.fields, 'label') ?? '';
  const engine = textOfField(node.fields, 'engine') ?? '';
  const formula = textOfField(node.fields, 'formula') ?? '';
  return {
    xmlid: node.xmlid,
    label,
    engine,
    formula,
    subformula: textOrNull(node.fields.get('subformula')),
    dateScope: textOrNull(node.fields.get('date_scope')) ?? 'strict_range',
    carryoverTarget: textOrNull(node.fields.get('carryover_target')),
    references: referencesOf(engine, formula),
  };
}

function collectLines(
  nodes: readonly RecordNode[],
  parentXmlid: string | null,
  parentLevel: number | null,
  out: Line[],
): void {
  for (const node of nodes) {
    const explicitLevel = integerOf(node.fields.get('hierarchy_level'));
    const level =
      explicitLevel ?? (parentLevel === null ? 1 : parentLevel + (parentLevel === 0 ? 3 : 2));
    const expressions = (node.fields.get('expression_ids')?.records ?? []).map(expressionOf);
    const children = node.fields.get('children_ids')?.records ?? [];
    // account.report.line.groupby is not set by this XML (nor on the report).
    const hasGroupby = false;
    const aggregates = expressions.some(
      (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
    );
    const foldability =
      children.length > 0
        ? 'always_unfolded'
        : hasGroupby && !aggregates
          ? 'foldable'
          : aggregates
            ? 'never_unfolded'
            : 'always_unfolded';
    out.push({
      xmlid: node.xmlid,
      code: textOfField(node.fields, 'code') ?? '',
      name: translated(node.fields, 'name'),
      hierarchyLevel: level,
      parentXmlid,
      sequence: 0,
      foldability,
      expressions,
    });
    collectLines(children, node.xmlid, level, out);
  }
}

const root = parseXml(await Bun.file(sourceFile).text());
if (root.attrs['auto_sequence'] !== undefined) {
  throw new Error('the source XML now sets auto_sequence; revisit the sequence model');
}
const reportNode = findRecord(root, 'account.report');
if (!reportNode) throw new Error('no account.report record in the source XML');

const columns = (reportNode.fields.get('column_ids')?.records ?? []).map((node) => ({
  xmlid: node.xmlid,
  sequence: 0,
  name: translated(node.fields, 'name'),
  expressionLabel: textOfField(node.fields, 'expression_label') ?? '',
  figureType: textOfField(node.fields, 'figure_type') ?? 'monetary',
}));

const lines: Line[] = [];
collectLines(reportNode.fields.get('line_ids')?.records ?? [], null, null, lines);

const report = {
  xmlid: reportNode.xmlid,
  name: translated(reportNode.fields, 'name'),
  countryRef: refOf(reportNode.fields, 'country_id') ?? '',
  rootReportRef: refOf(reportNode.fields, 'root_report_id') ?? '',
  allowForeignVat: boolOf(reportNode.fields, 'allow_foreign_vat') ?? false,
  availabilityCondition: textOfField(reportNode.fields, 'availability_condition') ?? 'always',
  // The XML root has no auto_sequence: Odoo leaves every sequence at 0.
  autoSequence: false,
  sequence: 0,
  columns,
  lines,
};

const expressions = lines.flatMap((line) => line.expressions);
const lineCodes = new Set(lines.map((line) => line.code));
const counts = {
  report: 1,
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
  aggregation: expressions.filter((expression) => expression.engine === 'aggregation').length,
  taxTags: expressions.filter((expression) => expression.engine === 'tax_tags').length,
  external: expressions.filter((expression) => expression.engine === 'external').length,
  text: expressions.filter((expression) => expression.engine === 'text').length,
  linesWithChildren: lines.filter((line) => lines.some((other) => other.parentXmlid === line.xmlid))
    .length,
  maxHierarchyLevel: Math.max(...lines.map((line) => line.hierarchyLevel)),
  tagNames: new Set(expressions.flatMap((expression) => expression.references.tags)).size,
  aggregationLineCodes: new Set(
    expressions.flatMap((expression) => expression.references.lineCodes),
  ).size,
  subformulas: expressions.filter((expression) => expression.subformula !== null).length,
  nonStrictDateScopes: expressions.filter((expression) => expression.dateScope !== 'strict_range')
    .length,
  carryoverTargets: expressions.filter((expression) => expression.carryoverTarget !== null).length,
};
const expected: Record<keyof typeof counts, number> = {
  report: 1,
  columns: 2,
  lines: 12,
  expressions: 18,
  aggregation: 7,
  taxTags: 11,
  external: 0,
  text: 0,
  linesWithChildren: 3,
  maxHierarchyLevel: 3,
  tagNames: 11,
  aggregationLineCodes: 11,
  subformulas: 2,
  nonStrictDateScopes: 0,
  carryoverTargets: 0,
};
const drift = (Object.keys(expected) as (keyof typeof counts)[]).filter(
  (key) => counts[key] !== expected[key],
);
if (drift.length > 0) {
  const detail = Object.fromEntries(
    drift.map((key) => [key, { got: counts[key], expected: expected[key] }]),
  );
  throw new Error(`count drift: ${JSON.stringify(detail)}`);
}

if (new Set(lines.map((line) => line.xmlid)).size !== lines.length)
  throw new Error('duplicate line xmlid');
if (new Set(lines.map((line) => line.code)).size !== lines.length)
  throw new Error('duplicate line code');
if (new Set(expressions.map((expression) => expression.xmlid)).size !== expressions.length) {
  throw new Error('duplicate expression xmlid');
}
for (const line of lines) {
  if (line.parentXmlid !== null && !lines.some((other) => other.xmlid === line.parentXmlid)) {
    throw new Error(`unknown parent ${line.parentXmlid} of ${line.xmlid}`);
  }
}
for (const expression of expressions) {
  for (const code of expression.references.lineCodes) {
    if (!lineCodes.has(code))
      throw new Error(`unknown aggregation line ${code} in ${expression.xmlid}`);
  }
  if (expression.carryoverTarget !== null) {
    const target = expression.carryoverTarget.split('.')[0] as string;
    if (!lineCodes.has(target)) throw new Error(`unknown carryover line ${target}`);
  }
}

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
