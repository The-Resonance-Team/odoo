/**
 * One-off generator for the Greek tax report structure.
 *
 * Reads odoo-old (Odoo 20 @67611077d3ee) l10n_gr
 * data/account_tax_report_data.xml and emits lib/report-bundle.json:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-gr/generate/report.ts
 *
 * The XML is Odoo record syntax (odoo/tools/convert.py _tag_record): nested
 * <record> elements under an o2m <field> become child rows of the enclosing
 * record. `ref` attributes are many2one xmlids, `eval` attributes are Python
 * literals, plain field text is the value.
 *
 * `sequence` reproduces the XML loader's auto_sequence counter
 * (convert.py:628, :662-666): one counter for the whole file, +10 per record
 * of a model with a sequence field, in document order. account.report,
 * account.report.column and account.report.line have one
 * (account_report.py:54, :441, :1048); account.report.expression does not.
 *
 * `aggregation_formula` is a non-stored shortcut with an inverse
 * (account_report.py:458, :581-652): loading it creates a `balance`
 * aggregation expression on the line. Those synthesized expressions are
 * emitted with xmlid null and source 'aggregation_formula'.
 *
 * Every count is asserted; drift fails loudly.
 */
import { resolve } from 'node:path';

import { childElements, parseXml, textContent, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_DIR
  ? resolve(process.env.ODOO_OLD_DIR)
  : resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOld, 'addons/l10n_gr/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');
const ODOO_COMMIT = '67611077d3ee';
const MODULE = 'l10n_gr';

type ScalarKind = 'text' | 'ref' | 'eval';
type Scalar = { kind: ScalarKind; value: string };

interface Rec {
  id: string;
  model: string;
  scalars: Map<string, Scalar>;
  records: Map<string, Rec[]>;
}

const document = parseXml(await Bun.file(sourceFile).text());
const all: Rec[] = [];

function walk(element: XmlElement): Rec {
  const rec: Rec = {
    id: element.attrs['id'] ?? '',
    model: element.attrs['model'] ?? '',
    scalars: new Map(),
    records: new Map(),
  };
  all.push(rec);
  for (const field of childElements(element, 'field')) {
    const name = field.attrs['name'] ?? '';
    const nested = childElements(field, 'record');
    if (nested.length > 0) {
      const list = rec.records.get(name) ?? [];
      rec.records.set(name, list);
      for (const child of nested) list.push(walk(child));
    } else if (field.attrs['ref'] !== undefined) {
      rec.scalars.set(name, { kind: 'ref', value: field.attrs['ref'] });
    } else if (field.attrs['eval'] !== undefined) {
      rec.scalars.set(name, { kind: 'eval', value: field.attrs['eval'] });
    } else {
      rec.scalars.set(name, { kind: 'text', value: textContent(field).trim() });
    }
  }
  return rec;
}

for (const record of childElements(document, 'record')) walk(record);
const report = all[0];
if (!report || report.model !== 'account.report') {
  throw new Error('first record is not account.report');
}

function scalar(rec: Rec, name: string, kind: ScalarKind): string {
  const found = rec.scalars.get(name);
  if (!found || found.kind !== kind) throw new Error(`${rec.id}.${name} is not ${kind}`);
  return found.value;
}

const text = (rec: Rec, name: string): string | null => rec.scalars.get(name)?.value ?? null;

function translated(rec: Rec, name: string): { en_US?: string; el_GR?: string } {
  const out: { en_US?: string; el_GR?: string } = {};
  const base = text(rec, name);
  const greek = text(rec, `${name}@el_GR`);
  if (base) out.en_US = base;
  if (greek) out.el_GR = greek;
  return out;
}

// Odoo auto_sequence: one counter for the file, only records of models with a sequence field.
const SEQUENCED = new Set(['account.report', 'account.report.column', 'account.report.line']);
const sequenceOf = new Map<string, number>();
let counter = 0;
for (const rec of all) {
  if (!SEQUENCED.has(rec.model)) continue;
  counter += 10;
  sequenceOf.set(rec.id, counter);
}

const unique = (values: readonly string[]): string[] => [...new Set(values)];

interface References {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
}

/** What a verbatim formula reads (account_report.py:972-995, account_account_tag.py:87-95). */
function references(engine: string, formula: string): References {
  const refs: References = { tags: [], lineCodes: [], accountCodes: [] };
  if (engine === 'tax_tags') {
    const tag = formula.trim().replace(/^-\s*/, '').trim();
    if (tag) refs.tags.push(tag);
  } else if (engine === 'aggregation') {
    for (const match of formula.matchAll(/([A-Za-z0-9_]+)\s*\.\s*[A-Za-z0-9_]+/g)) {
      refs.lineCodes.push(match[1] as string);
    }
  }
  refs.lineCodes = unique(refs.lineCodes);
  return refs;
}

type Foldability = 'always_unfolded' | 'never_unfolded' | 'foldable';
type ExpressionSource = 'xml' | 'aggregation_formula';

interface Expression {
  xmlid: string | null;
  source: ExpressionSource;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: References;
}

interface Line {
  xmlid: string;
  code: string | null;
  name: { en_US?: string; el_GR?: string };
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: Foldability;
  aggregationFormula: string | null;
  expressions: Expression[];
}

function makeExpression(input: Omit<Expression, 'references'>): Expression {
  return { ...input, references: references(input.engine, input.formula) };
}

function xmlExpression(rec: Rec): Expression {
  return makeExpression({
    xmlid: rec.id,
    source: 'xml',
    label: scalar(rec, 'label', 'text'),
    engine: scalar(rec, 'engine', 'text'),
    formula: scalar(rec, 'formula', 'text'),
    subformula: text(rec, 'subformula'),
    dateScope: text(rec, 'date_scope') ?? 'strict_range',
    carryoverTarget: text(rec, 'carryover_target'),
  });
}

const lines: Line[] = [];
function addLine(rec: Rec, parent: Line | null): void {
  const explicitLevel = text(rec, 'hierarchy_level');
  const parentLevel = parent?.hierarchyLevel ?? null;
  const computedLevel = parentLevel === null ? 1 : parentLevel + (parentLevel === 0 ? 3 : 2);
  const aggregationFormula = text(rec, 'aggregation_formula');
  const explicit = (rec.records.get('expression_ids') ?? []).map(xmlExpression);
  if (
    aggregationFormula !== null &&
    explicit.some((expression) => expression.label === 'balance')
  ) {
    throw new Error(`${rec.id} has both aggregation_formula and a balance expression`);
  }
  const expressions = [...explicit];
  if (aggregationFormula !== null) {
    expressions.push(
      makeExpression({
        xmlid: null,
        source: 'aggregation_formula',
        label: 'balance',
        engine: 'aggregation',
        // Odoo's inverse stores the shortcut value lstripped (account_report.py:619).
        formula: aggregationFormula.replace(/^[ \t\n]+/, ''),
        subformula: null,
        dateScope: 'strict_range',
        carryoverTarget: null,
      }),
    );
  }
  const children = rec.records.get('children_ids') ?? [];
  const hasAggregate = expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  const line: Line = {
    xmlid: rec.id,
    code: text(rec, 'code'),
    name: translated(rec, 'name'),
    hierarchyLevel: explicitLevel === null ? computedLevel : Number(explicitLevel),
    parentXmlid: parent?.xmlid ?? null,
    sequence: sequenceOf.get(rec.id) ?? 0,
    foldability:
      children.length > 0 ? 'always_unfolded' : hasAggregate ? 'never_unfolded' : 'always_unfolded',
    aggregationFormula,
    expressions,
  };
  lines.push(line);
  for (const child of children) addLine(child, line);
}

for (const rec of report.records.get('line_ids') ?? []) addLine(rec, null);

const columns = (report.records.get('column_ids') ?? []).map((rec) => ({
  xmlid: rec.id,
  sequence: sequenceOf.get(rec.id) ?? 0,
  name: translated(rec, 'name'),
  expressionLabel: scalar(rec, 'expression_label', 'text'),
  figureType: text(rec, 'figure_type') ?? 'monetary',
}));

const expressions = lines.flatMap((line) => line.expressions);
const explicitExpressions = expressions.filter((expression) => expression.source === 'xml');
const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  linesWithParent: lines.filter((line) => line.parentXmlid !== null).length,
  topLevelLines: lines.filter((line) => line.parentXmlid === null).length,
  xmlExpressions: explicitExpressions.length,
  aggregationShortcuts: expressions.length - explicitExpressions.length,
  effectiveExpressions: expressions.length,
  taxTagsExpressions: explicitExpressions.filter((e) => e.engine === 'tax_tags').length,
  aggregationExpressions: explicitExpressions.filter((e) => e.engine === 'aggregation').length,
  externalExpressions: explicitExpressions.filter((e) => e.engine === 'external').length,
  taxTagReferences: unique(expressions.flatMap((e) => e.references.tags)).length,
  aggregationReferences: unique(expressions.flatMap((e) => e.references.lineCodes)).length,
};
const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 1,
  lines: 64,
  linesWithParent: 61,
  topLevelLines: 3,
  xmlExpressions: 73,
  aggregationShortcuts: 7,
  effectiveExpressions: 80,
  taxTagsExpressions: 43,
  aggregationExpressions: 17,
  externalExpressions: 13,
  taxTagReferences: 43,
  aggregationReferences: 54,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const reportBundle = {
  provenance: {
    module: MODULE,
    source: 'data/account_tax_report_data.xml',
    odooCommit: ODOO_COMMIT,
  },
  counts,
  report: {
    xmlid: report.id,
    module: MODULE,
    name: translated(report, 'name'),
    countryRef: scalar(report, 'country_id', 'ref'),
    rootReportRef: scalar(report, 'root_report_id', 'ref'),
    allowForeignVat: scalar(report, 'allow_foreign_vat', 'eval') === 'True',
    availabilityCondition: scalar(report, 'availability_condition', 'text'),
    sequence: sequenceOf.get(report.id) ?? 0,
    columns,
    lines,
  },
};

await Bun.write(outFile, `${JSON.stringify(reportBundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
