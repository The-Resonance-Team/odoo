/**
 * One-off generator for the Zambia tax-report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_zm_account/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-zm-account/generate/report.ts
 *
 * The XML loader semantics reproduced here:
 * - `auto_sequence="1"` numbers every record of a model with a `sequence`
 *   field (account.report, account.report.line, account.report.column) by
 *   document order, +10 from 0, shared across those models within one
 *   top-level element (odoo/tools/convert.py:472-475, :628, :661-666).
 * - Nested `<record>` elements are one2many children, created after their
 *   parent with the inverse field set (convert.py:483-489).
 * - A line's `hierarchy_level`: explicit for titles, computed for children
 *   as parent + 3 when the parent is level 0, else parent + 2.
 * - `foldability` is _compute_foldability (account_report.py): children =>
 *   always_unfolded; else aggregation/external => never_unfolded; else
 *   always_unfolded. ZM sets no groupby, so 'foldable' cannot apply.
 * - Formula references follow the engines: tax_tags reads
 *   formula.lstrip('-') as a tag name (account_account_tag.py:87-95);
 *   aggregation reads line_code.expression_label terms
 *   (_get_aggregation_terms_details, account_report.py:972-995).
 */
import { resolve } from 'node:path';

import { translated } from './values';

interface XmlNode {
  name: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

function parseXml(s: string): XmlNode {
  const root: XmlNode = { name: '#root', attrs: {}, children: [], text: '' };
  const stack = [root];
  const re = /<(\/?)([a-zA-Z_][\w.:-]*)((?:\s+[^<>]*?)?)(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const [, close, name, attrsRaw, selfClose, text] = m;
    if (text !== undefined) {
      if (text.trim()) stack[stack.length - 1]!.text += text;
      continue;
    }
    if (close) {
      stack.pop();
      continue;
    }
    const attrs = Object.fromEntries(
      [...(attrsRaw ?? '').matchAll(/([\w-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]]),
    ) as Record<string, string>;
    const node: XmlNode = { name: name!, attrs, children: [], text: '' };
    stack[stack.length - 1]!.children.push(node);
    if (!selfClose) stack.push(node);
  }
  return root;
}

interface FieldValue {
  text: string | null;
  ref: string | null;
  eval: string | null;
  childXmlids: string[];
}

interface RecordNode {
  model: string;
  xmlid: string;
  parentXmlid: string | null;
  parentField: string | null;
  fields: Map<string, FieldValue>;
}

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const source = resolve(odooOld, 'addons/l10n_zm_account/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const doc = parseXml(await Bun.file(source).text());
const odoo = doc.children.find((c) => c.name === 'odoo');
if (!odoo) throw new Error(`no <odoo> root in ${source}`);
if (odoo.attrs['auto_sequence'] !== '1') throw new Error('expected auto_sequence="1"');

const records: RecordNode[] = [];
function walk(node: XmlNode, parentXmlid: string | null, parentField: string | null): void {
  const rec: RecordNode = {
    model: node.attrs['model'] ?? '',
    xmlid: node.attrs['id'] ?? '',
    parentXmlid,
    parentField,
    fields: new Map(),
  };
  if (!rec.xmlid) throw new Error(`record without id: ${JSON.stringify(node.attrs)}`);
  records.push(rec);
  for (const fieldNode of node.children.filter((c) => c.name === 'field')) {
    const field: FieldValue = {
      text: fieldNode.text.trim() || null,
      ref: fieldNode.attrs['ref'] ?? null,
      eval: fieldNode.attrs['eval'] ?? null,
      childXmlids: [],
    };
    for (const child of fieldNode.children.filter((c) => c.name === 'record')) {
      const before = records.length;
      walk(child, rec.xmlid, fieldNode.attrs['name'] ?? null);
      for (const created of records.slice(before)) {
        if (created.parentXmlid === rec.xmlid) field.childXmlids.push(created.xmlid);
      }
    }
    rec.fields.set(fieldNode.attrs['name'] ?? '', field);
  }
}
for (const child of odoo.children.filter((c) => c.name === 'record')) walk(child, null, null);

const ids = records.map((r) => r.xmlid);
if (new Set(ids).size !== ids.length) throw new Error('duplicate record id');
const byModel = (model: string): RecordNode[] => records.filter((r) => r.model === model);

// auto_sequence: the counter is shared by the models that have a sequence field.
const SEQ_MODELS = new Set(['account.report', 'account.report.line', 'account.report.column']);
const sequenceByXmlid = new Map<string, number>();
let counter = 0;
for (const rec of records) {
  if (!SEQ_MODELS.has(rec.model)) continue;
  const explicit = rec.fields.get('sequence')?.text;
  if (explicit) {
    sequenceByXmlid.set(rec.xmlid, Number(explicit));
  } else {
    counter += 10;
    sequenceByXmlid.set(rec.xmlid, counter);
  }
}

const lineRecords = byModel('account.report.line');
const lineXmlids = new Set(lineRecords.map((r) => r.xmlid));
const hierarchyLevel = new Map<string, number>();
for (const line of lineRecords) {
  const explicit = line.fields.get('hierarchy_level')?.text;
  if (explicit) {
    hierarchyLevel.set(line.xmlid, Number(explicit));
  } else if (line.parentXmlid && lineXmlids.has(line.parentXmlid)) {
    const parentLevel = hierarchyLevel.get(line.parentXmlid) ?? 1;
    hierarchyLevel.set(line.xmlid, parentLevel + (parentLevel === 0 ? 3 : 2));
  } else {
    hierarchyLevel.set(line.xmlid, 1);
  }
}

interface References {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
}

function referencesOf(engine: string, formula: string): References {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  const accountCodes: string[] = [];
  if (engine === 'tax_tags') {
    tags.push(formula.trim().replace(/\s+/g, ' ').replace(/^-/, ''));
  } else if (engine === 'aggregation') {
    const terms = formula.replace(/[\s()]/g, '').split(/[-+/*]/);
    for (const term of terms) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const code = term.split('.')[0];
      if (code && !lineCodes.includes(code)) lineCodes.push(code);
    }
  }
  return {
    tags: [...new Set(tags)],
    lineCodes,
    accountCodes,
  };
}

const expressionRecords = byModel('account.report.expression');
const expressionsByLine = new Map<string, RecordNode[]>();
for (const expression of expressionRecords) {
  const parent = expression.parentXmlid ?? '';
  if (!expressionsByLine.has(parent)) expressionsByLine.set(parent, []);
  expressionsByLine.get(parent)!.push(expression);
}

const childrenOf = new Map<string, string[]>();
for (const line of lineRecords) {
  if (!line.parentXmlid || !lineXmlids.has(line.parentXmlid)) continue;
  if (!childrenOf.has(line.parentXmlid)) childrenOf.set(line.parentXmlid, []);
  childrenOf.get(line.parentXmlid)!.push(line.xmlid);
}

const engineOf = (rec: RecordNode): string => rec.fields.get('engine')?.text ?? '';
const formulaOf = (rec: RecordNode): string => rec.fields.get('formula')?.text ?? '';

const foldabilityByXmlid = new Map<string, string>();
for (const line of lineRecords) {
  const expressions = expressionsByLine.get(line.xmlid) ?? [];
  const hasChildren = (childrenOf.get(line.xmlid) ?? []).length > 0;
  const aggregates = expressions.some((e) => {
    const engine = engineOf(e);
    return engine === 'aggregation' || engine === 'external';
  });
  foldabilityByXmlid.set(
    line.xmlid,
    hasChildren ? 'always_unfolded' : aggregates ? 'never_unfolded' : 'always_unfolded',
  );
}

const lines = lineRecords.map((line) => ({
  xmlid: line.xmlid,
  code: line.fields.get('code')?.text ?? null,
  name: translated(line.fields.get('name')?.text ?? ''),
  hierarchyLevel: hierarchyLevel.get(line.xmlid) ?? 1,
  parentXmlid: line.parentXmlid && lineXmlids.has(line.parentXmlid) ? line.parentXmlid : null,
  sequence: sequenceByXmlid.get(line.xmlid) ?? 0,
  foldability: foldabilityByXmlid.get(line.xmlid) ?? 'always_unfolded',
  expressions: (expressionsByLine.get(line.xmlid) ?? []).map((expression) => {
    const engine = engineOf(expression);
    const formula = formulaOf(expression);
    return {
      xmlid: expression.xmlid,
      label: expression.fields.get('label')?.text ?? '',
      engine,
      formula,
      subformula: expression.fields.get('subformula')?.text ?? null,
      figureType: expression.fields.get('figure_type')?.text ?? null,
      dateScope: expression.fields.get('date_scope')?.text ?? 'strict_range',
      carryoverTarget: expression.fields.get('carryover_target')?.text ?? null,
      references: referencesOf(engine, formula),
    };
  }),
}));

const columns = byModel('account.report.column').map((column) => ({
  xmlid: column.xmlid,
  sequence: sequenceByXmlid.get(column.xmlid) ?? 0,
  name: translated(column.fields.get('name')?.text ?? ''),
  expressionLabel: column.fields.get('expression_label')?.text ?? '',
  figureType: column.fields.get('figure_type')?.text ?? null,
}));

const reportRecord = byModel('account.report')[0];
if (!reportRecord) throw new Error('no account.report record');
const report = {
  xmlid: reportRecord.xmlid,
  name: translated(reportRecord.fields.get('name')?.text ?? ''),
  rootReportRef: reportRecord.fields.get('root_report_id')?.ref ?? null,
  countryRef: reportRecord.fields.get('country_id')?.ref ?? null,
  allowForeignVat: reportRecord.fields.get('allow_foreign_vat')?.eval === 'True',
  availabilityCondition: reportRecord.fields.get('availability_condition')?.text ?? null,
  sequence: sequenceByXmlid.get(reportRecord.xmlid) ?? 0,
  columns,
  lines,
};

const expressions = lines.flatMap((line) => line.expressions);
const counts = { columns: columns.length, lines: lines.length, expressions: expressions.length };
const expected = { columns: 2, lines: 42, expressions: 49 };
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const lineCodes = new Set(lines.flatMap((line) => (line.code ? [line.code] : [])));
if (lineCodes.size !== lines.filter((line) => line.code).length)
  throw new Error('duplicate line code');
for (const expression of expressions) {
  for (const code of expression.references.lineCodes) {
    if (!lineCodes.has(code)) throw new Error(`dangling aggregation line code: ${code}`);
  }
  if (expression.engine === 'account_codes') throw new Error('unexpected account_codes engine');
}
const lineSequences = lines.map((line) => line.sequence);
const expectedLineSequences = lines.map((_, index) => 40 + index * 10);
if (JSON.stringify(lineSequences) !== JSON.stringify(expectedLineSequences)) {
  throw new Error(`line sequence drift: ${lineSequences.join(',')}`);
}

const foldability = (kind: string): number =>
  lines.filter((line) => line.foldability === kind).length;
// 4 titles with children + 20 leaf lines without aggregation/external, 18 with them.
if (foldability('always_unfolded') !== 24 || foldability('never_unfolded') !== 18) {
  throw new Error('foldability drift');
}
const bundle = {
  provenance: {
    module: 'l10n_zm_account',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  report,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts)}\n`);
