/**
 * One-off generator for the Ecuador tax report structures (Reports 104, 103
 * and 105) of l10n_ec/data/account_tax_report_data.xml.
 *
 * Run from the repository root:
 *
 *   bun run packages/addon-l10n-ec/generate/report.ts /path/to/odoo-old
 *
 * After generating, format the JSON with the repository formatter
 * (`bun fmt packages/addon-l10n-ec/lib/report-bundle.json`) before committing.
 *
 * The XML is read the way Odoo's convert loader reads it
 * (odoo/tools/convert.py:450-480, :628, :661-666): nested <record> elements are
 * one2many children of the enclosing record, and the file root's
 * auto_sequence="1" assigns 10, 20, ... to every record of a model with a
 * sequence field, resetting for each top-level record. Foldability reproduces
 * _compute_foldability (addons/account/models/account_report.py:490-502).
 * tax_tags formulas record the tag name Odoo reads, formula.lstrip('-')
 * (addons/account/models/account_account_tag.py:87-95).
 */
import { resolve } from 'node:path';

const repoRoot = resolve(import.meta.dir, '../../..');
const odooRoot = process.argv[2] ?? resolve(repoRoot, '../odoo-old');
const xmlPath = resolve(odooRoot, 'addons/l10n_ec/data/account_tax_report_data.xml');
const outFile = resolve(import.meta.dir, '../lib/report-bundle.json');

interface RawRecord {
  xmlid: string;
  model: string;
  /** Enclosing record, whatever the enclosing field. */
  ownerXmlid: string | null;
  /** account.report.line parent_id: only records nested in children_ids. */
  parentXmlid: string | null;
  /** Nearest enclosing account.report xmlid (the record itself for a report). */
  reportXmlid: string | null;
  sequence: number | null;
  fields: Record<string, string>;
}

const text = await Bun.file(xmlPath).text();

function unescapeXml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)));
}

const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.line',
  'account.report.column',
]);
const records: RawRecord[] = [];
const recordStack: RawRecord[] = [];
const fieldStack: string[] = [];
let sequenceCounter = 0;

for (const rawLine of text.split('\n')) {
  const line = rawLine.trim();
  const recordOpen = /^<record id="([^"]+)" model="([^"]+)">$/.exec(line);
  if (recordOpen) {
    if (recordStack.length === 0) sequenceCounter = 0;
    const top = recordStack[recordStack.length - 1];
    const enclosingField = fieldStack[fieldStack.length - 1] ?? null;
    const nearestReport = [...recordStack].reverse().find((r) => r.model === 'account.report');
    const rec: RawRecord = {
      xmlid: recordOpen[1] as string,
      model: recordOpen[2] as string,
      ownerXmlid: top ? top.xmlid : null,
      parentXmlid: enclosingField === 'children_ids' && top ? top.xmlid : null,
      reportXmlid: nearestReport ? nearestReport.xmlid : null,
      sequence: null,
      fields: {},
    };
    if (rec.model === 'account.report') rec.reportXmlid = rec.xmlid;
    if (SEQUENCED_MODELS.has(rec.model)) {
      sequenceCounter += 10;
      rec.sequence = sequenceCounter;
    }
    records.push(rec);
    recordStack.push(rec);
    continue;
  }
  if (line === '</record>') {
    recordStack.pop();
    continue;
  }
  const fieldOpen = /^<field name="([^"]+)">$/.exec(line);
  if (fieldOpen) {
    fieldStack.push(fieldOpen[1] as string);
    continue;
  }
  if (line === '</field>') {
    fieldStack.pop();
    continue;
  }
  const fieldInline = /^<field name="([^"]+)">(.*)<\/field>$/.exec(line);
  if (fieldInline) {
    const current = recordStack[recordStack.length - 1];
    if (current) current.fields[fieldInline[1] as string] = unescapeXml(fieldInline[2] as string);
    continue;
  }
  const fieldRef = /^<field name="([^"]+)" ref="([^"]+)"\/>$/.exec(line);
  if (fieldRef) {
    const current = recordStack[recordStack.length - 1];
    if (current) current.fields[fieldRef[1] as string] = fieldRef[2] as string;
    continue;
  }
  // Only literal eval values are used by this file (allow_foreign_vat="True").
  const fieldEval = /^<field name="([^"]+)" eval="([^"]+)"\/>$/.exec(line);
  if (fieldEval) {
    const current = recordStack[recordStack.length - 1];
    if (current) current.fields[fieldEval[1] as string] = fieldEval[2] as string;
  }
}

const byModel = (model: string): RawRecord[] => records.filter((r) => r.model === model);
const textOf = (rec: RawRecord, field: string): string => rec.fields[field] ?? '';
const translatedOf = (rec: RawRecord, field: string) => {
  const en = textOf(rec, field);
  const es = textOf(rec, `${field}@es_419`);
  return { ...(en ? { en_US: en } : {}), ...(es ? { es_419: es } : {}) };
};

const reports = byModel('account.report').map((report) => {
  const columns = byModel('account.report.column').filter((c) => c.reportXmlid === report.xmlid);
  const lines = byModel('account.report.line').filter((l) => l.reportXmlid === report.xmlid);
  const lineXmlids = new Set(lines.map((l) => l.xmlid));
  for (const line of lines) {
    if (line.parentXmlid !== null && !lineXmlids.has(line.parentXmlid)) {
      throw new Error(`line ${line.xmlid} has a parent outside its report: ${line.parentXmlid}`);
    }
  }
  return {
    xmlid: report.xmlid,
    name: translatedOf(report, 'name'),
    countryRef: textOf(report, 'country_id'),
    rootReportRef: textOf(report, 'root_report_id'),
    allowForeignVat: textOf(report, 'allow_foreign_vat') === 'True',
    availabilityCondition: textOf(report, 'availability_condition') || null,
    sequence: report.sequence,
    columns: columns.map((column) => ({
      xmlid: column.xmlid,
      name: translatedOf(column, 'name'),
      expressionLabel: textOf(column, 'expression_label'),
      sequence: column.sequence,
    })),
    lines: lines.map((line) => {
      const expressions = byModel('account.report.expression').filter(
        (e) => e.ownerXmlid === line.xmlid,
      );
      const engines = expressions.map((e) => textOf(e, 'engine'));
      const hasChildren = lines.some((child) => child.parentXmlid === line.xmlid);
      const foldability = hasChildren
        ? 'always_unfolded'
        : engines.some((engine) => engine === 'aggregation' || engine === 'external')
          ? 'never_unfolded'
          : 'always_unfolded';
      return {
        xmlid: line.xmlid,
        code: textOf(line, 'code'),
        name: translatedOf(line, 'name'),
        hierarchyLevel: Number(textOf(line, 'hierarchy_level') || '0'),
        parentXmlid: line.parentXmlid,
        sequence: line.sequence,
        foldability,
        expressions: expressions.map((expression) => {
          const engine = textOf(expression, 'engine');
          const formula = textOf(expression, 'formula');
          return {
            xmlid: expression.xmlid,
            label: textOf(expression, 'label'),
            engine,
            formula,
            taxTags: engine === 'tax_tags' ? [formula.replace(/^-+/, '')] : [],
          };
        }),
      };
    }),
  };
});

const counts = {
  reports: reports.length,
  columns: reports.reduce((n, r) => n + r.columns.length, 0),
  lines: reports.reduce((n, r) => n + r.lines.length, 0),
  expressions: reports.reduce(
    (n, r) => n + r.lines.reduce((m, l) => m + l.expressions.length, 0),
    0,
  ),
  taxTagReferences: reports.reduce(
    (n, r) =>
      n + r.lines.reduce((m, l) => m + l.expressions.reduce((k, e) => k + e.taxTags.length, 0), 0),
    0,
  ),
};

const expected: Record<keyof typeof counts, number> = {
  reports: 3,
  columns: 3,
  lines: 385,
  expressions: 256,
  taxTagReferences: 256,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_ec',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  reports,
};
await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
