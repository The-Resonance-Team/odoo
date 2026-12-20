/**
 * One-off generator for the Georgian VAT Report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_ge/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run after generate/bundle.ts (the tag census is
 * checked against lib/bundle.json):
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-ge/generate/report.ts
 *
 * The XML sets no sequence: the recorded values reproduce Odoo's XML loader
 * auto_sequence counter (10, 20, ... shared by the records of a top-level
 * record whose model has a sequence field; odoo/tools/convert.py:620-630,
 * :660-666), so the report is 10, the columns 20-30 and the 109 line and
 * expression records 40-1120 in depth-first document order.
 *
 * hierarchyLevel is the XML value: account.report.line.hierarchy_level is a
 * stored compute with readonly=False (account_report.py:420-427, :468-475), so
 * an explicit XML value wins over the compute. No line in this report omits it.
 * foldability reproduces _compute_foldability (account_report.py:489-502):
 * children => always_unfolded; else aggregation/external => never_unfolded;
 * else always_unfolded (the report sets no groupby).
 *
 * references records what each verbatim formula reads, following the model
 * code: tax_tags formulas name a tax tag with every leading '-' stripped
 * (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
 * are sums of line_code.expression_label terms
 * (_get_aggregation_terms_details, account_report.py:972-995). The external
 * formulas are literal 'sum' and read nothing. Run `bun fmt` afterwards: the
 * repository formatter collapses short JSON arrays.
 */
import { resolve } from 'node:path';

import { readL10nGe } from './paths';
import { childrenNamed, parseXml, textOf, type XmlElement } from './xml';

interface Translated {
  readonly en_US?: string;
  readonly ka?: string;
}

interface References {
  readonly tags: string[];
  readonly lineCodes: string[];
  readonly accountCodes: string[];
}

interface Expression {
  readonly xmlid: string | null;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly figureType: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly sequence: number;
  readonly references: References;
}

interface Line {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: Translated;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  readonly expressions: Expression[];
}

interface Column {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: string;
  readonly expressionLabel: string;
  readonly figureType: string;
}

const field = (record: XmlElement, name: string): XmlElement | undefined =>
  record.children.find((child) => child.tag === 'field' && child.attrs.name === name);

const fieldText = (record: XmlElement, name: string): string | null => {
  const found = field(record, name);
  return found ? textOf(found) : null;
};

const fieldRef = (record: XmlElement, name: string): string | null =>
  field(record, name)?.attrs.ref ?? null;

const translated = (base: string | null, extra: string | null): Translated => {
  const text: { en_US?: string; ka?: string } = {};
  if (base) text.en_US = base;
  if (extra) text.ka = extra;
  return text;
};

function referencesOf(engine: string, formula: string): References {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  if (engine === 'tax_tags') {
    tags.push(formula.replace(/^-+/, ''));
  } else if (engine === 'aggregation') {
    const cleaned = formula.replace(/[\s()]/g, '');
    for (const term of cleaned.split(/[-+/*]/)) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      lineCodes.push(term.split('.')[0] as string);
    }
  }
  return { tags, lineCodes, accountCodes: [] };
}

const root = parseXml(await readL10nGe('data/account_tax_report_data.xml'));
const topRecords = childrenNamed(root, 'record');
const reportRecord = topRecords.find((record) => record.attrs.model === 'account.report');
if (!reportRecord) throw new Error('no account.report record in the report XML');

let sequenceCounter = 0;
const nextSequence = (): number => (sequenceCounter += 10);

const columns: Column[] = [];
const lines: Line[] = [];

const header = {
  xmlid: reportRecord.attrs.id as string,
  name: fieldText(reportRecord, 'name') ?? '',
  countryRef: fieldRef(reportRecord, 'country_id') ?? '',
  rootReportRef: fieldRef(reportRecord, 'root_report_id') ?? '',
  sequence: 0 as number,
  allowForeignVat: field(reportRecord, 'allow_foreign_vat')?.attrs.eval === 'True',
  availabilityCondition: fieldText(reportRecord, 'availability_condition') ?? '',
};

function walk(record: XmlElement, parentLineXmlid: string | null): void {
  const model = record.attrs.model;
  const xmlid = record.attrs.id as string;
  const sequence = nextSequence();
  let lineXmlid = parentLineXmlid;

  if (model === 'account.report') {
    header.sequence = sequence;
  } else if (model === 'account.report.column') {
    columns.push({
      xmlid,
      sequence,
      name: fieldText(record, 'name') ?? '',
      expressionLabel: fieldText(record, 'expression_label') ?? '',
      // account.report.column.figure_type default is 'monetary' (account_report.py:1049-1056).
      figureType: fieldText(record, 'figure_type') ?? 'monetary',
    });
  } else if (model === 'account.report.line') {
    lines.push({
      xmlid,
      code: fieldText(record, 'code'),
      name: translated(fieldText(record, 'name'), fieldText(record, 'name@ka')),
      hierarchyLevel: Number(fieldText(record, 'hierarchy_level') ?? '0'),
      parentXmlid: parentLineXmlid,
      sequence,
      foldability: 'always_unfolded',
      expressions: [],
    });
    lineXmlid = xmlid;
  } else if (model === 'account.report.expression') {
    if (parentLineXmlid === null) throw new Error(`expression ${xmlid} has no parent line`);
    const parent = lines.find((line) => line.xmlid === parentLineXmlid);
    if (!parent) throw new Error(`expression ${xmlid} has unknown parent ${parentLineXmlid}`);
    const engine = fieldText(record, 'engine') ?? '';
    const formula = fieldText(record, 'formula') ?? '';
    parent.expressions.push({
      xmlid,
      label: fieldText(record, 'label') ?? '',
      engine,
      formula,
      subformula: fieldText(record, 'subformula'),
      figureType: fieldText(record, 'figure_type'),
      // account.report.expression.date_scope default (account_report.py:694-704).
      dateScope: fieldText(record, 'date_scope') ?? 'strict_range',
      carryoverTarget: fieldText(record, 'carryover_target'),
      sequence,
      references: referencesOf(engine, formula),
    });
    lineXmlid = null;
  } else {
    throw new Error(`unexpected model ${model}`);
  }

  for (const recordField of childrenNamed(record, 'field')) {
    for (const child of childrenNamed(recordField, 'record')) {
      walk(child, lineXmlid);
    }
  }
}

walk(reportRecord, null);

const childParents = new Set(
  lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
);
for (const line of lines) {
  const aggregates = line.expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  const foldability = childParents.has(line.xmlid)
    ? 'always_unfolded'
    : aggregates
      ? 'never_unfolded'
      : 'always_unfolded';
  line.foldability = foldability;
}

const expressions = lines.flatMap((line) => line.expressions);
const counts = {
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
  taxTags: expressions.filter((expression) => expression.engine === 'tax_tags').length,
  aggregation: expressions.filter((expression) => expression.engine === 'aggregation').length,
  external: expressions.filter((expression) => expression.engine === 'external').length,
  lineCodes: lines.filter((line) => line.code !== null).length,
};
const expected: Record<keyof typeof counts, number> = {
  columns: 2,
  lines: 42,
  expressions: 67,
  taxTags: 55,
  aggregation: 10,
  external: 2,
  lineCodes: 38,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const codeSet = new Set(lines.flatMap((line) => (line.code === null ? [] : [line.code])));
for (const expression of expressions) {
  for (const code of expression.references.lineCodes) {
    if (!codeSet.has(code)) throw new Error(`aggregation references unknown line code ${code}`);
  }
}

const bundle = (await Bun.file(resolve(import.meta.dir, '../lib/bundle.json')).json()) as {
  tagNames: readonly string[];
};
const bundleTags = new Set(bundle.tagNames);
const reportTags = new Set(expressions.flatMap((expression) => expression.references.tags));
const reportOnly = [...reportTags].filter((tag) => !bundleTags.has(tag)).sort();
const bundleOnly = [...bundleTags].filter((tag) => !reportTags.has(tag)).sort();
if (reportOnly.join(',') !== '26(B),26(T)') {
  throw new Error(`report-only tax tags drifted: ${reportOnly.join(',') || '(none)'}`);
}
if (bundleOnly.join(',') !== '') {
  throw new Error(`tax tags absent from the report drifted: ${bundleOnly.join(',') || '(none)'}`);
}

const out = {
  provenance: {
    module: 'l10n_ge',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  reportOnlyTags: reportOnly,
  bundleOnlyTags: bundleOnly,
  ...header,
  columns,
  lines,
};

await Bun.write(
  resolve(import.meta.dir, '../lib/report-bundle.json'),
  `${JSON.stringify(out, null, 2)}\n`,
);
process.stdout.write(
  `wrote report-bundle.json\n${JSON.stringify({ counts, reportOnly, bundleOnly }, null, 2)}\n`,
);
