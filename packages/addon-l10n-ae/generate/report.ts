/**
 * One-off generator for the United Arab Emirates VAT201 report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_ae/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ae/generate/report.ts
 *
 * The XML is one account.report (tax_report), 3 columns, 24 lines and 45
 * expressions, nested through children_ids/expression_ids fields. `sequence`
 * reproduces the XML loader auto_sequence counter (odoo/tools/convert.py:628,
 * :662-666): one counter shared by every record of a model with a sequence
 * field, 10 per record, in document order (report 10, columns 20-40, lines
 * 50-280). `hierarchyLevel` reproduces _compute_hierarchy_level
 * (account_report.py:468-475); the XML explicit values (0 on the three roots)
 * win. `foldability` reproduces _compute_foldability
 * (addons/account/models/account_report.py:490-502). `references` records what
 * each formula reads: tax_tags names a tax tag (leading '-' stripped,
 * account_account_tag.py:87-95), aggregation terms are split like
 * _get_aggregation_terms_details (account_report.py:972-995).
 *
 * The JSON output is then formatted with `bun fmt` (the repository formatter).
 */
import { resolve } from 'node:path';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const xmlFile = resolve(odooOld, 'addons/l10n_ae/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const xml = await Bun.file(xmlFile).text();

interface FieldValue {
  readonly text?: string;
  readonly ref?: string;
  readonly eval?: string;
}

interface RawRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: Map<string, FieldValue>;
  readonly children: RawRecord[];
}

const TOKEN =
  /<record\s+id="(?<recId>[^"]+)"\s+model="(?<recModel>[^"]+)">|<\/record>|<field\s+name="(?<fieldName>[^"]+)"(?:\s+ref="(?<ref>[^"]+)")?(?:\s+eval="(?<eval>[^"]+)")?\s*\/>|<field\s+name="(?<textName>[^"]+)">(?<text>[^<]*)<\/field>/g;

const roots: RawRecord[] = [];
const stack: RawRecord[] = [];
for (const match of xml.matchAll(TOKEN)) {
  const groups = match.groups ?? {};
  if (groups['recId']) {
    const record: RawRecord = {
      id: groups['recId'],
      model: groups['recModel'] ?? '',
      fields: new Map(),
      children: [],
    };
    const parent = stack[stack.length - 1];
    if (parent) parent.children.push(record);
    else roots.push(record);
    stack.push(record);
  } else if (match[0] === '</record>') {
    stack.pop();
  } else {
    const record = stack[stack.length - 1];
    if (!record) throw new Error(`field outside a record: ${match[0]}`);
    if (groups['fieldName']) {
      record.fields.set(groups['fieldName'], { ref: groups['ref'], eval: groups['eval'] });
    } else if (groups['textName']) {
      record.fields.set(groups['textName'], { text: (groups['text'] ?? '').trim() });
    }
  }
}

const all: RawRecord[] = [];
const walk = (record: RawRecord): void => {
  all.push(record);
  record.children.forEach(walk);
};
roots.forEach(walk);

const byModel = (model: string): RawRecord[] => all.filter((r) => r.model === model);
const fieldText = (r: RawRecord, name: string): string => r.fields.get(name)?.text ?? '';
const fieldRef = (r: RawRecord, name: string): string | null => r.fields.get(name)?.ref ?? null;
const fieldBool = (r: RawRecord, name: string): boolean =>
  (r.fields.get(name)?.eval ?? '').toLowerCase() === 'true';

// auto_sequence: 10 per record of a model with a sequence field, document order.
const SEQUENCED = new Set(['account.report', 'account.report.line', 'account.report.column']);
const sequences = new Map<string, number>();
let counter = 0;
for (const record of all) {
  if (!SEQUENCED.has(record.model)) continue;
  counter += 10;
  sequences.set(record.id, counter);
}

/** _get_aggregation_terms_details: split on operators, skip plain numbers. */
function aggregationLineCodes(formula: string): string[] {
  const codes: string[] = [];
  const terms = formula.replace(/[\s()]/g, '').split(/[-+/*]/);
  for (const term of terms) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const code = term.split('.')[0] ?? '';
    if (!codes.includes(code)) codes.push(code);
  }
  return codes;
}

function references(
  engine: string,
  formula: string,
): {
  tags: string[];
  lineCodes: string[];
} {
  if (engine === 'tax_tags') return { tags: [formula.replace(/^-/, '')], lineCodes: [] };
  if (engine === 'aggregation') return { tags: [], lineCodes: aggregationLineCodes(formula) };
  return { tags: [], lineCodes: [] };
}

interface ReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: string;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: string;
  readonly expressions: readonly unknown[];
}

function lineRecord(
  record: RawRecord,
  parentXmlid: string | null,
  parentLevel: number | null,
): ReportLine {
  const expressions = record.children
    .filter((child) => child.model === 'account.report.expression')
    .map((expression) => {
      const engine = fieldText(expression, 'engine');
      const formula = fieldText(expression, 'formula');
      return {
        xmlid: expression.id,
        label: fieldText(expression, 'label'),
        engine,
        formula,
        subformula: fieldText(expression, 'subformula') || null,
        references: references(engine, formula),
      };
    });
  const childLines = record.children.filter((child) => child.model === 'account.report.line');
  const aggregates = expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  const foldability =
    childLines.length > 0 ? 'always_unfolded' : aggregates ? 'never_unfolded' : 'always_unfolded';
  // _compute_hierarchy_level (account_report.py:468-475): roots 1, then +3
  // below a level-0 line and +2 below any other; the XML value wins when set
  // (the three root lines set 0).
  const explicitLevel = fieldText(record, 'hierarchy_level');
  const hierarchyLevel =
    explicitLevel !== ''
      ? Number(explicitLevel)
      : parentLevel === null
        ? 1
        : parentLevel + (parentLevel === 0 ? 3 : 2);
  return {
    xmlid: record.id,
    code: fieldText(record, 'code') || null,
    name: fieldText(record, 'name'),
    hierarchyLevel,
    parentXmlid,
    sequence: sequences.get(record.id) ?? 0,
    foldability,
    expressions,
  };
}

const reportRecord = byModel('account.report')[0];
if (!reportRecord) throw new Error('no account.report record');

const lines: ReportLine[] = [];
const collectLines = (
  record: RawRecord,
  parentXmlid: string | null,
  parentLevel: number | null,
): void => {
  for (const child of record.children) {
    if (child.model !== 'account.report.line') continue;
    const line = lineRecord(child, parentXmlid, parentLevel);
    lines.push(line);
    collectLines(child, child.id, line.hierarchyLevel);
  }
};
collectLines(reportRecord, null, null);

const columns = byModel('account.report.column').map((column) => ({
  xmlid: column.id,
  sequence: sequences.get(column.id) ?? 0,
  name: fieldText(column, 'name'),
  expressionLabel: fieldText(column, 'expression_label'),
}));

const expressions = lines.flatMap((line) => line.expressions as { engine: string }[]);
const counts = {
  columns: columns.length,
  lines: lines.length,
  rootLines: lines.filter((line) => line.parentXmlid === null).length,
  expressions: expressions.length,
  taxTagsExpressions: expressions.filter((e) => e.engine === 'tax_tags').length,
  aggregationExpressions: expressions.filter((e) => e.engine === 'aggregation').length,
  externalExpressions: expressions.filter((e) => e.engine === 'external').length,
};
const expected: Record<keyof typeof counts, number> = {
  columns: 3,
  lines: 24,
  rootLines: 3,
  expressions: 45,
  taxTagsExpressions: 26,
  aggregationExpressions: 10,
  externalExpressions: 9,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_ae',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  report: {
    xmlid: reportRecord.id,
    name: fieldText(reportRecord, 'name'),
    countryRef: fieldRef(reportRecord, 'country_id'),
    rootReportRef: fieldRef(reportRecord, 'root_report_id'),
    allowForeignVat: fieldBool(reportRecord, 'allow_foreign_vat'),
    availabilityCondition: fieldText(reportRecord, 'availability_condition'),
    sequence: sequences.get(reportRecord.id) ?? 0,
    columns,
    lines,
  },
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
