/**
 * One-off generator for the l10n_rw tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_rw/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-rw/generate/report.ts
 *
 * The XML is walked as a record/field stream (no DOM dependency): each
 * <record> keeps its id, model, parent record and text/eval/ref fields.
 *
 * Derived values mirror the Odoo 20 models:
 * - sequence: the XML loader auto_sequence counter (odoo/tools/convert.py:628,
 *   :661-666), shared by every record whose model has a sequence field.
 *   account.report.expression has none, so only the report, its columns and
 *   its lines consume it.
 * - hierarchyLevel: explicit XML value wins; otherwise
 *   _compute_hierarchy_level (addons/account/models/account_report.py:468-475).
 * - foldability: _compute_foldability (account_report.py:489-502).
 * - references: tax_tags formulas name a tag (account_account_tag.py:87-95),
 *   aggregation formulas name line_code.expression_label terms
 *   (_get_aggregation_terms_details, account_report.py:972-995).
 */
import { resolve } from 'node:path';

const workspaceRoot = resolve(import.meta.dir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(workspaceRoot, '../odoo-old');
const sourceFile = resolve(odooOld, 'addons/l10n_rw/data/account_tax_report_data.xml');
const outFile = resolve(import.meta.dir, '../lib/report-bundle.json');

interface XmlRecord {
  readonly id: string;
  readonly model: string;
  readonly parentId: string | null;
  readonly fields: Record<string, string>;
}

const ATTRIBUTE = /([\w:.-]+)="([^"]*)"/g;

function attributes(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const match of text.matchAll(ATTRIBUTE)) out[match[1] as string] = match[2] as string;
  return out;
}

/**
 * Record/field stream over the XML. Text fields keep their text verbatim
 * (formula spacing is significant); ref and eval fields are prefixed.
 */
function parseRecords(xml: string): XmlRecord[] {
  const records: XmlRecord[] = [];
  const stack: XmlRecord[] = [];
  const token = /<record\b([^>]*)>|<\/record>|<field\b([^>]*?)(?:\/>|>([^<]*)<\/field>)/g;
  for (const match of xml.matchAll(token)) {
    const [whole, recordAttrs, fieldAttrs, fieldText] = match;
    if (whole.startsWith('</record')) {
      stack.pop();
      continue;
    }
    if (recordAttrs !== undefined) {
      const attrs = attributes(recordAttrs);
      if (!attrs['id'] || !attrs['model']) throw new Error('record without id or model');
      const record: XmlRecord = {
        id: attrs['id'],
        model: attrs['model'],
        parentId: stack.at(-1)?.id ?? null,
        fields: {},
      };
      stack.push(record);
      records.push(record);
      continue;
    }
    const parent = stack.at(-1);
    if (!parent || fieldAttrs === undefined) continue;
    const attrs = attributes(fieldAttrs);
    const name = attrs['name'];
    if (!name) continue;
    if (fieldText !== undefined) parent.fields[name] = fieldText;
    else if (attrs['ref']) parent.fields[name] = `@ref:${attrs['ref']}`;
    else if (attrs['eval']) parent.fields[name] = `@eval:${attrs['eval']}`;
  }
  return records;
}

const xml = await Bun.file(sourceFile).text();
const records = parseRecords(xml);

const reportRecord = records.find((record) => record.model === 'account.report');
if (!reportRecord) throw new Error('no account.report record');
const columns = records.filter((record) => record.model === 'account.report.column');
const lines = records.filter((record) => record.model === 'account.report.line');
const expressions = records.filter((record) => record.model === 'account.report.expression');

// Models with a sequence field; account.report.expression has none.
const SEQUENCED = new Set(['account.report', 'account.report.column', 'account.report.line']);
const sequenceById = new Map<string, number>();
let nextSequence = 0;
for (const record of records) {
  if (!SEQUENCED.has(record.model)) continue;
  nextSequence += 10;
  sequenceById.set(record.id, nextSequence);
}

const text = (value: string | undefined): { en_US?: string } => (value ? { en_US: value } : {});
const evalValue = (value: string | undefined): boolean => value === '@eval:True';

interface TermDetails {
  readonly tags: string[];
  readonly lineCodes: string[];
  readonly accountCodes: string[];
}

/** What a verbatim formula reads, per engine (see the file doc comment). */
function references(engine: string, formula: string): TermDetails {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  if (engine === 'tax_tags') {
    // account.account.tag._get_tax_tags_domain: name = formula.lstrip('-').
    tags.push(formula.replace(/^-+/, ''));
  } else if (engine === 'aggregation') {
    const terms = formula.replace(/[\s()]/g, '').split(/[-+/*]/);
    for (const term of terms) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const code = term.split('.')[0] as string;
      if (!lineCodes.includes(code)) lineCodes.push(code);
    }
  }
  // No RW expression uses the account_codes engine; its prefix extraction
  // (ACCOUNT_CODES_ENGINE_TERM_REGEX, account_report.py:30-35) is not exercised.
  return { tags, lineCodes, accountCodes: [] };
}

const expressionByLine = new Map<string, XmlRecord[]>();
for (const expression of expressions) {
  const list = expressionByLine.get(expression.parentId as string) ?? [];
  list.push(expression);
  expressionByLine.set(expression.parentId as string, list);
}

const childLineIds = new Set(lines.map((line) => line.fields['parent_id']).filter(Boolean));

const reportLines = lines.map((line) => {
  const own = expressionByLine.get(line.id) ?? [];
  const parentRef = line.fields['parent_id'];
  const parentXmlid = parentRef ? parentRef.replace('@ref:', '') : null;
  const levelOf = (row: XmlRecord): number => {
    const explicit = row.fields['hierarchy_level'];
    if (explicit) return Number(explicit);
    const rowParentRef = row.fields['parent_id'];
    const rowParent = rowParentRef
      ? lines.find((candidate) => candidate.id === rowParentRef.replace('@ref:', ''))
      : undefined;
    if (!rowParent) return 1;
    const parentLevel = levelOf(rowParent);
    return parentLevel + (parentLevel === 0 ? 3 : 2);
  };
  const hierarchyLevel = levelOf(line);
  const foldability = childLineIds.has(line.id)
    ? 'always_unfolded'
    : own.some((expression) =>
          ['aggregation', 'external'].includes(expression.fields['engine'] ?? ''),
        )
      ? 'never_unfolded'
      : 'always_unfolded';
  return {
    xmlid: line.id,
    code: line.fields['code'] ?? '',
    name: text(line.fields['name']),
    hierarchyLevel,
    parentXmlid,
    sequence: sequenceById.get(line.id) as number,
    foldability,
    expressions: own.map((expression) => ({
      xmlid: expression.id,
      label: expression.fields['label'] ?? '',
      engine: expression.fields['engine'] ?? '',
      formula: expression.fields['formula'] ?? '',
      subformula: expression.fields['subformula'] ?? null,
      dateScope: expression.fields['date_scope'] ?? 'strict_range',
      carryoverTarget: expression.fields['carryover_target'] ?? null,
      references: references(expression.fields['engine'] ?? '', expression.fields['formula'] ?? ''),
    })),
  };
});

const reportColumns = columns.map((column) => ({
  xmlid: column.id,
  sequence: sequenceById.get(column.id) as number,
  name: text(column.fields['name']),
  expressionLabel: column.fields['expression_label'] ?? '',
  // account.report.column.figure_type default is 'monetary' (account_report.py:1051).
  figureType: column.fields['figure_type'] ?? 'monetary',
}));

const counts = {
  reports: 1,
  columns: reportColumns.length,
  lines: reportLines.length,
  expressions: reportLines.reduce((sum, line) => sum + line.expressions.length, 0),
};

const expected = { reports: 1, columns: 2, lines: 19, expressions: 21 };
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const report = {
  xmlid: reportRecord.id,
  name: text(reportRecord.fields['name']),
  countryRef: (reportRecord.fields['country_id'] ?? '').replace('@ref:', ''),
  rootReportRef: (reportRecord.fields['root_report_id'] ?? '').replace('@ref:', ''),
  allowForeignVat: evalValue(reportRecord.fields['allow_foreign_vat']),
  availabilityCondition: reportRecord.fields['availability_condition'] ?? null,
  sequence: sequenceById.get(reportRecord.id) as number,
  columns: reportColumns,
  lines: reportLines,
};

const bundle = {
  provenance: {
    module: 'l10n_rw',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  report,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts)}\n`);
