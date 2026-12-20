/**
 * One-off generator for the German tax report structure and account tags.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_de/data/account_account_tags_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-de/generate/report.ts
 *
 * The XML declares 73 account.account.tag records plus one account.report
 * (Tax Report / UStVA) with 2 columns, 49 lines and 76 expressions. Sequences
 * reproduce Odoo's XML-loader auto_sequence counter
 * (odoo/tools/convert.py:628, :662-666): a single counter shared by every
 * record of a model with a sequence field, incremented by 10 in document
 * order. Foldability reproduces _compute_foldability
 * (addons/account/models/account_report.py:490-502): children =>
 * always_unfolded, else aggregation/external => never_unfolded, else
 * always_unfolded.
 */
import { resolve } from 'node:path';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOld, 'addons/l10n_de/data/account_account_tags_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

interface RawRecord {
  xmlid: string;
  model: string;
  parentXmlid: string | null;
  fields: Record<string, string | boolean | number>;
  sequence: number | null;
}

const SEQUENCE_MODELS = new Set(['account.report', 'account.report.column', 'account.report.line']);

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-z]+);/g, (whole, entity: string) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(parseInt(entity.slice(1), 10));
    return ENTITIES[entity] ?? whole;
  });
}

function parseLiteral(raw: string): string | boolean | number {
  if (raw === 'True') return true;
  if (raw === 'False') return false;
  if (/^-?\d+$/.test(raw)) return Number(raw);
  return raw;
}

function parseXml(text: string): RawRecord[] {
  const records: RawRecord[] = [];
  const stack: RawRecord[] = [];
  let sequence = 0;
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    const open = /^<record id="([^"]+)" model="([^"]+)">$/.exec(line);
    if (open) {
      const rec: RawRecord = {
        xmlid: open[1] as string,
        model: open[2] as string,
        parentXmlid: stack[stack.length - 1]?.xmlid ?? null,
        fields: {},
        sequence: null,
      };
      if (SEQUENCE_MODELS.has(rec.model)) {
        sequence += 10;
        rec.sequence = sequence;
      }
      stack.push(rec);
      records.push(rec);
      continue;
    }
    if (line === '</record>') {
      stack.pop();
      continue;
    }
    const selfClosing = /^<field name="([^"]+)"([^>]*)\/>$/.exec(line);
    if (selfClosing) {
      const [, name, attrs] = selfClosing;
      const rec = stack[stack.length - 1];
      if (!rec || !name) continue;
      const ref = /ref="([^"]+)"/.exec(attrs as string);
      const evalAttr = /eval="([^"]+)"/.exec(attrs as string);
      if (ref) rec.fields[name] = `ref:${ref[1]}`;
      else if (evalAttr) rec.fields[name] = parseLiteral(decodeEntities(evalAttr[1] as string));
      continue;
    }
    const inline = /^<field name="([^"]+)">([^<]*)<\/field>$/.exec(line);
    if (inline) {
      const [, name, value] = inline;
      const rec = stack[stack.length - 1];
      if (rec && name) rec.fields[name] = decodeEntities(value as string);
    }
  }
  return records;
}

const text = await Bun.file(sourceFile).text();
const records = parseXml(text);
const byId = new Map(records.map((r) => [r.xmlid, r]));

const MODEL_COUNTS: Record<string, number> = {};
for (const rec of records) MODEL_COUNTS[rec.model] = (MODEL_COUNTS[rec.model] ?? 0) + 1;

const expectedModels: Record<string, number> = {
  'account.report': 1,
  'account.report.column': 2,
  'account.report.line': 49,
  'account.report.expression': 76,
  'account.account.tag': 73,
};
for (const [model, want] of Object.entries(expectedModels)) {
  if ((MODEL_COUNTS[model] ?? 0) !== want) {
    throw new Error(`count drift ${model}: ${MODEL_COUNTS[model] ?? 0}, expected ${want}`);
  }
}

const textOf = (value: string | boolean | number | undefined): string =>
  typeof value === 'string' ? value : '';
const translated = (en: string, de: string): { en_US?: string; de_DE?: string } => {
  const out: { en_US?: string; de_DE?: string } = {};
  if (en) out.en_US = en;
  if (de) out.de_DE = de;
  return out;
};
const refOf = (value: string | boolean | number | undefined): string | null =>
  typeof value === 'string' && value.startsWith('ref:') ? value.slice(4) : null;

function references(
  engine: string,
  formula: string,
): {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
} {
  if (engine === 'tax_tags') {
    return { tags: [formula.replace(/^-\s*/, '')], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    const codes = new Set<string>();
    for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
      if (term && !/^([0-9]*[.])?[0-9]*$/.test(term)) codes.add(term.split('.')[0] as string);
    }
    return { tags: [], lineCodes: [...codes], accountCodes: [] };
  }
  if (engine === 'account_codes') {
    return { tags: [], lineCodes: [], accountCodes: [formula] };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

const reportRecord = records.find((r) => r.model === 'account.report');
if (!reportRecord) throw new Error('no account.report record');

const columns = records
  .filter((r) => r.model === 'account.report.column')
  .map((r) => ({
    xmlid: r.xmlid,
    sequence: r.sequence,
    name: translated(textOf(r.fields['name']), textOf(r.fields['name@de'])),
    expressionLabel: textOf(r.fields['expression_label']),
  }));

const lines = records
  .filter((r) => r.model === 'account.report.line')
  .map((r) => {
    const expressions = records
      .filter((e) => e.model === 'account.report.expression' && e.parentXmlid === r.xmlid)
      .map((e) => {
        const engine = textOf(e.fields['engine']);
        const formula = textOf(e.fields['formula']);
        return {
          xmlid: e.xmlid,
          label: textOf(e.fields['label']),
          engine,
          formula,
          subformula: textOf(e.fields['subformula']) || null,
          dateScope: textOf(e.fields['date_scope']) || 'strict_range',
          carryoverTarget: textOf(e.fields['carryover_target']) || null,
          references: references(engine, formula),
        };
      });
    const hasChildren = records.some(
      (c) => c.parentXmlid === r.xmlid && c.model === 'account.report.line',
    );
    const engines = expressions.map((e) => e.engine);
    const foldability = hasChildren
      ? 'always_unfolded'
      : engines.some((e) => e === 'aggregation' || e === 'external')
        ? 'never_unfolded'
        : 'always_unfolded';
    return {
      xmlid: r.xmlid,
      code: textOf(r.fields['code']) || null,
      name: translated(textOf(r.fields['name']), textOf(r.fields['name@de'])),
      hierarchyLevel: Number(r.fields['hierarchy_level'] ?? 0),
      parentXmlid: r.parentXmlid,
      sequence: r.sequence,
      foldability,
      aggregationFormula: textOf(r.fields['aggregation_formula']) || null,
      expressions,
    };
  });

const tags = records
  .filter((r) => r.model === 'account.account.tag')
  .map((r) => ({
    xmlid: r.xmlid,
    name: translated(textOf(r.fields['name']), textOf(r.fields['name@de'])),
    applicability: textOf(r.fields['applicability']),
    countryXmlid: refOf(r.fields['country_id']),
  }));

const report = {
  xmlid: reportRecord.xmlid,
  name: translated(textOf(reportRecord.fields['name']), textOf(reportRecord.fields['name@de'])),
  countryXmlid: refOf(reportRecord.fields['country_id']),
  rootReportXmlid: refOf(reportRecord.fields['root_report_id']),
  allowForeignVat: reportRecord.fields['allow_foreign_vat'] === true,
  availabilityCondition: textOf(reportRecord.fields['availability_condition']) || null,
  sequence: reportRecord.sequence,
  columns,
  lines,
};

if (lines.reduce((n, l) => n + l.expressions.length, 0) !== 76) throw new Error('expression drift');
if (tags.filter((t) => t.applicability === 'taxes').length !== 3) throw new Error('tax tag drift');
if (byId.size !== records.length) throw new Error('duplicate xmlid');

const output = {
  provenance: {
    module: 'l10n_de',
    odooCommit: '67611077d3ee',
    source: 'data/account_account_tags_data.xml',
  },
  tags,
  report,
};

await Bun.write(outFile, `${JSON.stringify(output, null, 2)}\n`);
process.stdout.write(
  `wrote ${outFile}\n${JSON.stringify({ tags: tags.length, columns: columns.length, lines: lines.length, expressions: lines.reduce((n, l) => n + l.expressions.length, 0), sequences: { report: report.sequence, firstColumn: columns[0]?.sequence, lastLine: lines[lines.length - 1]?.sequence } }, null, 2)}\n`,
);
