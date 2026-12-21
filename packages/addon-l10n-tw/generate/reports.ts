/**
 * One-off generator for the Taiwan tax report structures
 * (l10n_tw/data/tax_report_401.xml, tax_report_403.xml, tax_report_404.xml).
 *
 * Emits lib/report-bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-tw/generate/reports.ts /path/to/odoo-old
 *
 * Run `bun fmt` afterwards: the repository formatter collapses short JSON
 * arrays. The XML nests account.report.line records inside the children_ids field of
 * their parent and account.report.expression records inside expression_ids.
 * Sequences reproduce Odoo's XML-loader auto_sequence counter
 * (odoo/tools/convert.py:628, :661-666): one counter per file, +10 for every
 * record whose model has a sequence field, in document order. Foldability
 * reproduces account.report.line._compute_foldability
 * (addons/account/models/account_report.py:490-502), including explicit XML
 * values. Report and column names merge the zh_TW PO translations, which the
 * XML leaves out (only lines carry inline name@zh_TW).
 */
import { parsePo, translationsByRef } from './po';
import { LIB_DIR, ODOO_COMMIT, readL10n } from './source';
import { evalBool, translated, type TwTranslatedText } from './values';
import { parseXml, type XmlNode } from './xml';

interface XmlField {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly text: string;
  readonly records: readonly XmlRecord[];
}

interface XmlRecord {
  readonly xmlid: string;
  readonly model: string;
  readonly fields: readonly XmlField[];
}

function toRecord(node: XmlNode): XmlRecord {
  const fields: XmlField[] = [];
  for (const field of node.children) {
    if (field.tag !== 'field') continue;
    const records: XmlRecord[] = [];
    for (const child of field.children) if (child.tag === 'record') records.push(toRecord(child));
    fields.push({
      name: field.attrs['name'] ?? '',
      attrs: field.attrs,
      text: field.text,
      records,
    });
  }
  return { xmlid: node.attrs['id'] ?? '', model: node.attrs['model'] ?? '', fields };
}

function fieldOf(record: XmlRecord, name: string): XmlField | undefined {
  return record.fields.find((field) => field.name === name);
}

function textOf(record: XmlRecord, name: string): string {
  return fieldOf(record, name)?.text ?? '';
}

/** Pre-order document walk: a record, then the records nested in its fields. */
function* walk(record: XmlRecord): Generator<XmlRecord> {
  yield record;
  for (const field of record.fields) for (const child of field.records) yield* walk(child);
}

const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);

function withSequences(records: readonly XmlRecord[]): Map<string, number> {
  const sequences = new Map<string, number>();
  let counter = 0;
  for (const record of records) {
    for (const node of walk(record)) {
      if (!SEQUENCED_MODELS.has(node.model)) continue;
      if (fieldOf(node, 'sequence')) {
        sequences.set(node.xmlid, Number(textOf(node, 'sequence')));
        continue;
      }
      counter += 10;
      sequences.set(node.xmlid, counter);
    }
  }
  return sequences;
}

function foldability(
  line: XmlRecord,
  children: readonly XmlRecord[],
  engines: readonly string[],
): string {
  const explicit = textOf(line, 'foldability');
  if (explicit) return explicit;
  if (children.length > 0) return 'always_unfolded';
  if (engines.some((engine) => engine === 'aggregation' || engine === 'external')) {
    return 'never_unfolded';
  }
  return 'always_unfolded';
}

const poText = await readL10n('i18n/zh_TW.po');
const poByRef = translationsByRef(parsePo(poText));

function translatedName(record: XmlRecord, model: string): TwTranslatedText {
  const base = translated(textOf(record, 'name'), textOf(record, 'name@zh_TW'));
  const po = poByRef.get(`model:${model},name:l10n_tw.${record.xmlid}`);
  if (!po) return base;
  return { ...base, zh_TW: po };
}

interface ReportJson {
  readonly xmlid: string;
  readonly name: TwTranslatedText;
  readonly sequence: number;
  readonly rootReportRef: string | null;
  readonly countryRef: string | null;
  readonly filterMultiCompany: string | null;
  readonly defaultOpeningDateFilter: string | null;
  readonly onlyTaxExigible: boolean;
  readonly columns: readonly unknown[];
  readonly lines: readonly unknown[];
}

function lineJson(
  line: XmlRecord,
  parentXmlid: string | null,
  sequences: Map<string, number>,
): Record<string, unknown> {
  const children = fieldOf(line, 'children_ids')?.records ?? [];
  const expressions = fieldOf(line, 'expression_ids')?.records ?? [];
  const expressionJson = expressions.map((expression) => ({
    xmlid: expression.xmlid,
    label: textOf(expression, 'label'),
    engine: textOf(expression, 'engine'),
    formula: textOf(expression, 'formula'),
    subformula: textOf(expression, 'subformula') || null,
  }));
  return {
    xmlid: line.xmlid,
    code: textOf(line, 'code'),
    name: translatedName(line, 'account.report.line'),
    hierarchyLevel: Number(textOf(line, 'hierarchy_level')),
    parentXmlid,
    sequence: sequences.get(line.xmlid) ?? null,
    foldability: foldability(
      line,
      children,
      expressionJson.map((expression) => expression.engine),
    ),
    expressions: expressionJson,
    children: children.map((child) => lineJson(child, line.xmlid, sequences)),
  };
}

function flattenLines(lines: readonly Record<string, unknown>[]): Record<string, unknown>[] {
  return lines.flatMap((line) => {
    const { children, ...rest } = line;
    void children;
    return [rest, ...flattenLines(line['children'] as Record<string, unknown>[])];
  });
}

const REPORT_FILES = [
  'data/tax_report_401.xml',
  'data/tax_report_403.xml',
  'data/tax_report_404.xml',
];
const reports: ReportJson[] = [];
let columnCount = 0;
let lineCount = 0;
let expressionCount = 0;

const reportTexts = await Promise.all(REPORT_FILES.map((file) => readL10n(file)));
for (const [index, file] of REPORT_FILES.entries()) {
  const root = parseXml(reportTexts[index] as string);
  const records: XmlRecord[] = [];
  for (const node of root.children) if (node.tag === 'record') records.push(toRecord(node));
  const sequences = withSequences(records);
  const reportRecord = records.find((record) => record.model === 'account.report');
  if (!reportRecord) throw new Error(`no account.report in ${file}`);
  const columns = fieldOf(reportRecord, 'column_ids')?.records ?? [];
  const rootLines = fieldOf(reportRecord, 'line_ids')?.records ?? [];
  const lines = rootLines.map((line) => lineJson(line, null, sequences));
  const flat = flattenLines(lines);
  const expressions = flat.flatMap((line) => line['expressions'] as unknown[]);
  columnCount += columns.length;
  lineCount += flat.length;
  expressionCount += expressions.length;
  reports.push({
    xmlid: reportRecord.xmlid,
    name: translatedName(reportRecord, 'account.report'),
    sequence: sequences.get(reportRecord.xmlid) ?? 0,
    rootReportRef: fieldOf(reportRecord, 'root_report_id')?.attrs['ref'] ?? null,
    countryRef: fieldOf(reportRecord, 'country_id')?.attrs['ref'] ?? null,
    filterMultiCompany: textOf(reportRecord, 'filter_multi_company') || null,
    defaultOpeningDateFilter: textOf(reportRecord, 'default_opening_date_filter') || null,
    onlyTaxExigible: evalBool(fieldOf(reportRecord, 'only_tax_exigible')?.attrs['eval'] ?? 'False'),
    columns: columns.map((column) => ({
      xmlid: column.xmlid,
      sequence: sequences.get(column.xmlid) ?? null,
      name: translatedName(column, 'account.report.column'),
      expressionLabel: textOf(column, 'expression_label'),
      figureType: textOf(column, 'figure_type') || null,
    })),
    lines: flat,
  });
}

if (reports.length !== 3) throw new Error(`report drift: ${reports.length}`);
if (columnCount !== 6) throw new Error(`column drift: ${columnCount}`);
if (lineCount !== 144) throw new Error(`line drift: ${lineCount}`);
if (expressionCount !== 191) throw new Error(`expression drift: ${expressionCount}`);

const bundle = {
  provenance: {
    module: 'l10n_tw',
    odooCommit: ODOO_COMMIT,
    sources: REPORT_FILES,
    translations: 'i18n/zh_TW.po (report and column names only)',
  },
  reports,
};
await Bun.write(`${LIB_DIR}/report-bundle.json`, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(
  `wrote lib/report-bundle.json\n${JSON.stringify({ reports: reports.length, columnCount, lineCount, expressionCount }, null, 2)}\n`,
);
