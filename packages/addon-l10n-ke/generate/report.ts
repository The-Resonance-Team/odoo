/**
 * One-off generator for the Kenya tax-report structures (VAT + withholding).
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ke report XML and
 * emits lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ke/generate/report.ts
 *
 * Provenance:
 *   addons/l10n_ke/data/account_tax_report_data.xml
 *   addons/l10n_ke/data/account_wh_tax_report_data.xml
 *
 * The XML values are copied verbatim (formulas keep sign and spacing). Odoo's
 * XML-loader auto_sequence assignment is not modelled; sequence is not in the
 * XML and the report engine is not built here. The generator checks every
 * tax_tags formula names a tag of lib/bundle.json and every aggregation term
 * names a line code of the same report, then asserts the record counts.
 */
import { resolve } from 'node:path';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_ke');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');
const bundleFile = resolve(generatorDir, '../lib/bundle.json');

interface XmlField {
  readonly name: string;
  readonly ref: string | null;
  readonly eval: string | null;
  readonly text: string | null;
  readonly records: readonly XmlRecord[];
}
interface XmlRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: readonly XmlField[];
}

function attr(attrs: string, name: string): string | null {
  const match = new RegExp(`\\b${name}="([^"]*)"`).exec(attrs);
  return match?.[1] ?? null;
}

type Frame =
  | { kind: 'record'; id: string; model: string; fields: XmlField[] }
  | {
      kind: 'field';
      name: string;
      ref: string | null;
      eval: string | null;
      text: string;
      records: XmlRecord[];
    };

function parseRecords(xml: string): XmlRecord[] {
  const roots: XmlRecord[] = [];
  const stack: Frame[] = [];
  const token = /<(\/?)(record|field)\b([^>]*?)(\/?)>|([^<]+)/g;
  for (const match of xml.matchAll(token)) {
    const [, closing, tag, attrs = '', selfClosing, textToken] = match;
    if (textToken !== undefined) {
      const top = stack[stack.length - 1];
      if (top?.kind === 'field') top.text += textToken;
      continue;
    }
    if (tag === 'record' && !closing && !selfClosing) {
      stack.push({
        kind: 'record',
        id: attr(attrs, 'id') ?? '',
        model: attr(attrs, 'model') ?? '',
        fields: [],
      });
      continue;
    }
    if (tag === 'record' && closing) {
      const done = stack.pop();
      if (!done || done.kind !== 'record') throw new Error('unbalanced record');
      const node: XmlRecord = { id: done.id, model: done.model, fields: done.fields };
      const parent = stack[stack.length - 1];
      if (parent?.kind === 'field') parent.records.push(node);
      else if (parent) throw new Error(`record ${done.id} nested directly in a record`);
      else roots.push(node);
      continue;
    }
    if (tag === 'field' && !closing && !selfClosing) {
      stack.push({
        kind: 'field',
        name: attr(attrs, 'name') ?? '',
        ref: attr(attrs, 'ref'),
        eval: attr(attrs, 'eval'),
        text: '',
        records: [],
      });
      continue;
    }
    if (tag === 'field' && !closing && selfClosing) {
      const owner = stack[stack.length - 1];
      if (!owner || owner.kind !== 'record') throw new Error('field outside a record');
      owner.fields.push({
        name: attr(attrs, 'name') ?? '',
        ref: attr(attrs, 'ref'),
        eval: attr(attrs, 'eval'),
        text: null,
        records: [],
      });
      continue;
    }
    if (tag === 'field' && closing) {
      const done = stack.pop();
      if (!done || done.kind !== 'field') throw new Error('unbalanced field');
      const owner = stack[stack.length - 1];
      if (!owner || owner.kind !== 'record') throw new Error('field outside a record');
      owner.fields.push({
        name: done.name,
        ref: done.ref,
        eval: done.eval,
        text: done.text.trim() === '' ? null : done.text.trim(),
        records: done.records,
      });
    }
  }
  if (stack.length !== 0) throw new Error('unbalanced XML records');
  return roots;
}
function field(record: XmlRecord, name: string): XmlField | undefined {
  return record.fields.find((f) => f.name === name);
}

function text(record: XmlRecord, name: string): string | null {
  const f = field(record, name);
  return f?.text ?? null;
}

interface ReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string | null;
  readonly carryoverTarget: string | null;
}

interface ReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: string;
  readonly hierarchyLevel: number | null;
  readonly parentXmlid: string | null;
  readonly aggregationFormula: string | null;
  readonly expressions: readonly ReportExpression[];
}

interface ReportColumn {
  readonly xmlid: string;
  readonly name: string;
  readonly expressionLabel: string;
}

interface Report {
  readonly xmlid: string;
  readonly name: string;
  readonly rootReportRef: string | null;
  readonly countryRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly columns: readonly ReportColumn[];
  readonly lines: readonly ReportLine[];
}

function toExpression(record: XmlRecord): ReportExpression {
  return {
    xmlid: record.id,
    label: text(record, 'label') ?? '',
    engine: text(record, 'engine') ?? '',
    formula: text(record, 'formula') ?? '',
    subformula: text(record, 'subformula'),
    dateScope: text(record, 'date_scope'),
    carryoverTarget: text(record, 'carryover_target'),
  };
}

function toLine(record: XmlRecord, parentXmlid: string | null): ReportLine {
  const expressions = (field(record, 'expression_ids')?.records ?? []).map(toExpression);
  const hierarchy = text(record, 'hierarchy_level');
  return {
    xmlid: record.id,
    code: text(record, 'code'),
    name: text(record, 'name') ?? '',
    hierarchyLevel: hierarchy === null ? null : Number(hierarchy),
    parentXmlid,
    aggregationFormula: text(record, 'aggregation_formula'),
    expressions,
  };
}

function flattenLines(
  records: readonly XmlRecord[],
  parentXmlid: string | null = null,
): ReportLine[] {
  const lines: ReportLine[] = [];
  for (const record of records) {
    lines.push(toLine(record, parentXmlid));
    lines.push(...flattenLines(field(record, 'children_ids')?.records ?? [], record.id));
  }
  return lines;
}

function toReport(record: XmlRecord): Report {
  const allowForeignVat = field(record, 'allow_foreign_vat');
  return {
    xmlid: record.id,
    name: text(record, 'name') ?? '',
    rootReportRef: field(record, 'root_report_id')?.ref ?? null,
    countryRef: field(record, 'country_id')?.ref ?? null,
    allowForeignVat: allowForeignVat?.eval === 'True',
    availabilityCondition: text(record, 'availability_condition'),
    columns: (field(record, 'column_ids')?.records ?? []).map((c) => ({
      xmlid: c.id,
      name: text(c, 'name') ?? '',
      expressionLabel: text(c, 'expression_label') ?? '',
    })),
    lines: flattenLines(field(record, 'line_ids')?.records ?? []),
  };
}

async function readReport(relPath: string): Promise<Report> {
  const records = parseRecords(await Bun.file(resolve(l10nDir, relPath)).text());
  const reports = records.filter((r) => r.model === 'account.report');
  if (reports.length !== 1)
    throw new Error(`expected one account.report in ${relPath}, got ${reports.length}`);
  return toReport(reports[0] as XmlRecord);
}

const vat = await readReport('data/account_tax_report_data.xml');
const withholding = await readReport('data/account_wh_tax_report_data.xml');

const counts = {
  vatColumns: vat.columns.length,
  vatLines: vat.lines.length,
  vatExpressions: vat.lines.reduce((sum, l) => sum + l.expressions.length, 0),
  withholdingColumns: withholding.columns.length,
  withholdingLines: withholding.lines.length,
  withholdingExpressions: withholding.lines.reduce((sum, l) => sum + l.expressions.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  vatColumns: 2,
  vatLines: 26,
  vatExpressions: 38,
  withholdingColumns: 1,
  withholdingLines: 6,
  withholdingExpressions: 4,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = (await Bun.file(bundleFile).json()) as { tagNames: readonly string[] };
const knownTags = new Set(bundle.tagNames);
for (const report of [vat, withholding]) {
  const knownCodes = new Set(
    report.lines.map((l) => l.code).filter((c): c is string => c !== null),
  );
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      if (expression.engine === 'tax_tags') {
        const tag = expression.formula.trim().replace(/^-/, '');
        if (!knownTags.has(tag)) throw new Error(`unknown tax tag: ${expression.xmlid} -> ${tag}`);
      }
      if (expression.engine === 'aggregation') {
        for (const term of expression.formula.matchAll(/\bbox_\d+\./g)) {
          const code = term[0].slice(0, -1);
          if (!knownCodes.has(code))
            throw new Error(`unknown line code: ${expression.xmlid} -> ${code}`);
        }
      }
    }
  }
}

const output = {
  provenance: {
    module: 'l10n_ke',
    odooCommit: '67611077d3ee',
    sources: ['data/account_tax_report_data.xml', 'data/account_wh_tax_report_data.xml'],
  },
  counts,
  vat,
  withholding,
};

await Bun.write(outFile, `${JSON.stringify(output, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
