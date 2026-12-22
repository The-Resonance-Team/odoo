/**
 * One-off generator for the Slovenian (l10n_si) tax report structures.
 *
 * Reads the four Odoo 20 report data files from the pinned odoo-old checkout
 * (Odoo 20 @67611077d3ee) and emits lib/report-bundle.json. Run from the
 * repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-si/generate/report.ts
 *
 * Provenance:
 *   addons/l10n_si/data/account_tax_report_data.xml     (VAT Return, DDV-O)
 *   addons/l10n_si/data/account_tax_report_ir_data.xml  (Payable VAT, IR)
 *   addons/l10n_si/data/account_tax_report_pd_data.xml  (VAT RC, PD-O)
 *   addons/l10n_si/data/account_tax_report_pr_data.xml  (Receivable VAT, PR)
 *
 * Every file starts with <odoo auto_sequence="1">, so a record without an
 * explicit <field name="sequence"> gets Odoo's XML-loader counter
 * (odoo/tools/convert.py:473-475, 628, 662-666): a per-file counter starting
 * at 0 that advances by 10 for every record of a model that has a sequence
 * field, assigned only when the pre-increment value is truthy.
 */
import { resolve } from 'node:path';

import { parseXml, type XmlNode } from './support';
import {
  expressionOf,
  foldabilityOf,
  integer,
  parseRecord,
  translated,
  type Column,
  type Line,
  type OdooRecord,
  type Report,
  type TranslatedText,
} from './report-records';

const repoRoot = resolve(import.meta.dir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_si');
const outFile = resolve(import.meta.dir, '../lib/report-bundle.json');

const SOURCES = [
  'data/account_tax_report_data.xml',
  'data/account_tax_report_ir_data.xml',
  'data/account_tax_report_pd_data.xml',
  'data/account_tax_report_pr_data.xml',
] as const;

interface Draft {
  xmlid: string;
  name: TranslatedText;
  countryRef: string | null;
  rootReportRef: string | null;
  sequence: number;
  columns: Column[];
  lines: Line[];
}

function buildReports(xml: XmlNode): Report[] {
  let counter = 0;
  const nextSequence = (): number => {
    const value = counter;
    counter += 10;
    return value;
  };

  const reports: Draft[] = [];
  let current: Draft | null = null;

  const sequenceOf = (record: OdooRecord): number => {
    const explicit = integer(record, 'sequence');
    if (explicit !== null) return explicit;
    const auto = nextSequence();
    return auto || 0;
  };

  const addLines = (records: readonly OdooRecord[], parentXmlid: string | null): void => {
    for (const record of records) {
      const sequence = sequenceOf(record);
      const expressions = (record.fields.get('expression_ids')?.records ?? []).map(expressionOf);
      const draft = current;
      if (!draft) throw new Error(`line ${record.xmlid} outside a report`);
      draft.lines.push({
        xmlid: record.xmlid,
        code: record.fields.get('code')?.text?.trim() || null,
        name: translated(record, 'name'),
        hierarchyLevel: integer(record, 'hierarchy_level') ?? 0,
        parentXmlid,
        sequence,
        foldability: foldabilityOf(
          (record.fields.get('children_ids')?.records ?? []).length > 0,
          expressions,
        ),
        expressions,
      });
      addLines(record.fields.get('children_ids')?.records ?? [], record.xmlid);
    }
  };

  const document = xml.children.find((c) => c.tag === 'odoo') ?? xml;
  for (const record of document.children
    .filter((c): c is XmlNode => c.tag === 'record')
    .map(parseRecord)) {
    if (record.model !== 'account.report') continue;
    const draft: Draft = {
      xmlid: record.xmlid,
      name: translated(record, 'name'),
      countryRef: record.fields.get('country_id')?.ref ?? null,
      rootReportRef: record.fields.get('root_report_id')?.ref ?? null,
      sequence: sequenceOf(record),
      columns: [],
      lines: [],
    };
    current = draft;
    for (const column of record.fields.get('column_ids')?.records ?? []) {
      draft.columns.push({
        xmlid: column.xmlid,
        name: translated(column, 'name'),
        expressionLabel: column.fields.get('expression_label')?.text ?? '',
        sequence: sequenceOf(column),
      });
    }
    addLines(record.fields.get('line_ids')?.records ?? [], null);
    reports.push(draft);
  }
  return reports;
}

const documents = await Promise.all(
  SOURCES.map(async (source) => parseXml(await Bun.file(resolve(l10nDir, source)).text())),
);
const reports: Report[] = documents.flatMap((xml) => buildReports(xml));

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
      n +
      r.lines.reduce(
        (m, l) => m + l.expressions.reduce((k, e) => k + e.references.tags.length, 0),
        0,
      ),
    0,
  ),
  aggregationReferences: reports.reduce(
    (n, r) =>
      n +
      r.lines.reduce(
        (m, l) => m + l.expressions.reduce((k, e) => k + e.references.lineCodes.length, 0),
        0,
      ),
    0,
  ),
  accountCodeReferences: 0,
};

const expected: Record<keyof typeof counts, number> = {
  reports: 4,
  columns: 4,
  lines: 95,
  expressions: 95,
  taxTagReferences: 78,
  aggregationReferences: 120,
  accountCodeReferences: 0,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const lineCodes = new Set(
  reports.flatMap((r) => r.lines.map((l) => l.code).filter((c): c is string => Boolean(c))),
);
for (const report of reports) {
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      for (const code of expression.references.lineCodes) {
        if (!lineCodes.has(code)) {
          throw new Error(`dangling aggregation reference: ${expression.xmlid} -> ${code}`);
        }
      }
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_si',
    odooCommit: '67611077d3ee',
    sources: SOURCES,
  },
  counts,
  reports,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
