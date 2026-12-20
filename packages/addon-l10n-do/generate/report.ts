/**
 * One-off generator for the l10n_do IT-1 tax report structure.
 *
 * Reads addons/l10n_do/data/account_tax_report_data.xml from the pinned
 * odoo-old checkout and emits lib/report-bundle.json:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-do/generate/report.ts
 *
 * The XML is one field per line, so a line scanner is enough: record tags open
 * and close frames, scalar fields become frame values, and the frame stack
 * gives the parent line (children_ids / expression_ids nesting). Sequence is
 * Odoo's XML-loader auto_sequence (convert.py:628,661-665): a counter starting
 * at 10 for every record whose model has a sequence field, in document order.
 * Expressions nested in a line are not counted, matching the recorded
 * Vietnam report bundle. The generator asserts the expected record counts.
 */
import { resolve } from 'node:path';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD_ROOT
  ? resolve(process.env.ODOO_OLD_ROOT)
  : resolve(repoRoot, '../odoo-old');
const source = resolve(odooRoot, 'addons/l10n_do/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

interface Frame {
  model: string;
  id: string;
  fields: Map<string, string>;
  attrs: Map<string, Map<string, string>>;
  children: Frame[];
  parent: Frame | null;
}

const text = await Bun.file(source).text();
const roots: Frame[] = [];
const order: Frame[] = [];
const stack: Frame[] = [];
const recordOpen = /<record\s+([^>]*)>/;
const attrRe = /([\w:-]+)="([^"]*)"/g;

function attrsOf(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of raw.matchAll(attrRe)) out[m[1] as string] = m[2] as string;
  return out;
}

for (const rawLine of text.split('\n')) {
  const line = rawLine.trim();
  const open = recordOpen.exec(line);
  if (open) {
    const attrs = attrsOf(open[1] as string);
    const frame: Frame = {
      model: attrs['model'] ?? '',
      id: attrs['id'] ?? '',
      fields: new Map(),
      attrs: new Map(),
      children: [],
      parent: stack[stack.length - 1] ?? null,
    };
    if (frame.parent) frame.parent.children.push(frame);
    else roots.push(frame);
    stack.push(frame);
    order.push(frame);
    continue;
  }
  if (line.startsWith('</record>')) {
    stack.pop();
    continue;
  }
  const field = /^<field\s+([^>]*)>(.*)<\/field>$/.exec(line) ?? /^<field\s+([^>]*)\/>$/.exec(line);
  if (!field) continue;
  const frame = stack[stack.length - 1];
  if (!frame) continue;
  const attrs = attrsOf(field[1] as string);
  const name = attrs['name'];
  if (!name) continue;
  const value = field[2] ?? '';
  if (value) frame.fields.set(name, value);
  if (attrs['ref']) frame.attrs.set(name, new Map([['ref', attrs['ref']]]));
  else if (attrs['eval']) frame.attrs.set(name, new Map([['eval', attrs['eval']]]));
}

const refOf = (frame: Frame, name: string): string | null =>
  frame.attrs.get(name)?.get('ref') ?? null;
const evalOf = (frame: Frame, name: string): string | null =>
  frame.attrs.get(name)?.get('eval') ?? null;

const sequence = new Map<Frame, number>();
let counter = 0;
for (const frame of order) {
  if (['account.report', 'account.report.column', 'account.report.line'].includes(frame.model)) {
    counter += 10;
    sequence.set(frame, counter);
  }
}

interface Line {
  xmlid: string;
  sequence: number | null;
  code: string | null;
  name: { en_US?: string; es_419?: string };
  hierarchyLevel: number | null;
  aggregationFormula: string | null;
  expressions: {
    xmlid: string;
    label: string | null;
    engine: string | null;
    formula: string | null;
  }[];
  children: Line[];
}

const translated = (frame: Frame, field: string): { en_US?: string; es_419?: string } => {
  const out: { en_US?: string; es_419?: string } = {};
  const base = frame.fields.get(field);
  const es = frame.fields.get(field + '@es_419');
  if (base) out.en_US = base;
  if (es) out.es_419 = es;
  return out;
};

const toLine = (frame: Frame): Line => ({
  xmlid: frame.id,
  sequence: sequence.get(frame) ?? null,
  code: frame.fields.get('code') ?? null,
  name: translated(frame, 'name'),
  hierarchyLevel: frame.fields.has('hierarchy_level')
    ? Number(frame.fields.get('hierarchy_level'))
    : null,
  aggregationFormula: frame.fields.get('aggregation_formula') ?? null,
  expressions: frame.children
    .filter((c) => c.model === 'account.report.expression')
    .map((c) => ({
      xmlid: c.id,
      label: c.fields.get('label') ?? null,
      engine: c.fields.get('engine') ?? null,
      formula: c.fields.get('formula') ?? null,
    })),
  children: frame.children.filter((c) => c.model === 'account.report.line').map(toLine),
});

const reportFrame = roots.find((f) => f.model === 'account.report');
if (!reportFrame) throw new Error('no account.report record');
const columns = reportFrame.children
  .filter((f) => f.model === 'account.report.column')
  .map((f) => ({
    xmlid: f.id,
    sequence: sequence.get(f) ?? null,
    name: translated(f, 'name'),
    expressionLabel: f.fields.get('expression_label') ?? null,
  }));
const lines = reportFrame.children.filter((f) => f.model === 'account.report.line').map(toLine);

const countLines = (rows: readonly Line[]): number =>
  rows.reduce((n, row) => n + 1 + countLines(row.children), 0);
const countExpressions = (rows: readonly Line[]): number =>
  rows.reduce((n, row) => n + row.expressions.length + countExpressions(row.children), 0);

const counts = {
  reports: 1,
  columns: columns.length,
  lines: countLines(lines),
  expressions: countExpressions(lines),
};
const expected = { reports: 1, columns: 1, lines: 25, expressions: 18 };
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_do',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  report: {
    xmlid: reportFrame.id,
    sequence: sequence.get(reportFrame) ?? null,
    name: translated(reportFrame, 'name'),
    rootReportXmlid: refOf(reportFrame, 'root_report_id'),
    countryXmlid: refOf(reportFrame, 'country_id'),
    allowForeignVat: evalOf(reportFrame, 'allow_foreign_vat') === 'True',
    availabilityCondition: reportFrame.fields.get('availability_condition') ?? null,
  },
  columns,
  lines,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts)}\n`);
