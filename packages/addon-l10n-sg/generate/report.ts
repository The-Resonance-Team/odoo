/**
 * One-off generator for the SG tax report structure.
 *
 * Reads odoo-old addons/l10n_sg/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-sg/generate/report.ts
 *
 * Sequence values reproduce the XML loader auto_sequence counter
 * (odoo/tools/convert.py:472-475, :628, :661-665): a single counter shared by
 * every record of a model that has a sequence field, in depth-first document
 * order. Foldability reproduces _compute_foldability
 * (addons/account/models/account_report.py:490-502) for this report, which
 * sets no groupby. The line-level aggregation_formula shortcut materializes a
 * 'balance' aggregation expression through _inverse_aggregation_formula
 * (:581-582, :593-615), so it is recorded as a generated expression.
 */
import { resolve } from 'node:path';

import { elements, parseRecord, parseXml } from './xml';
import type { XmlNode, XmlRecord } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const xmlFile = resolve(odooOld, 'addons/l10n_sg/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const document = parseXml(await Bun.file(xmlFile).text());
const topRecords = elements(document)
  .filter((child) => child.tag === 'record')
  .map(parseRecord);

// --- sequences: Odoo's shared auto_sequence counter ---------------------------
const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);
const sequences = new Map<string, number>();
let sequence = 0;
const walkSequences = (node: XmlNode): void => {
  if (node.kind !== 'element') return;
  if (node.tag === 'record' && SEQUENCED_MODELS.has(node.attrs['model'] ?? '')) {
    sequence += 10;
    sequences.set(node.attrs['id'] ?? '', sequence);
  }
  for (const child of node.children) walkSequences(child);
};
walkSequences(document);

const textField = (record: XmlRecord, name: string): string | null => {
  const field = record.fields.get(name);
  return field?.kind === 'text' ? field.text : null;
};
const refField = (record: XmlRecord, name: string): string | null => {
  const field = record.fields.get(name);
  return field?.kind === 'ref' ? field.value : null;
};
const evalField = (record: XmlRecord, name: string): string | null => {
  const field = record.fields.get(name);
  return field?.kind === 'eval' ? field.value : null;
};
const recordsField = (record: XmlRecord, name: string): readonly XmlRecord[] => {
  const field = record.fields.get(name);
  return field?.kind === 'records' ? field.records : [];
};

// --- references read by a formula -------------------------------------------
interface References {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

const unique = (values: readonly string[]): string[] => [...new Set(values)];

function referencesFor(engine: string, formula: string): References {
  if (engine === 'tax_tags') {
    const normalized = formula.trim().replace(/^-\s*/, '').replace(/\s+/g, ' ');
    return { tags: [normalized], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    const lineCodes = [...formula.matchAll(/\b([A-Za-z0-9_]+)\.[A-Za-z0-9_]+/g)].map(
      (match) => match[1] as string,
    );
    return { tags: [], lineCodes: unique(lineCodes), accountCodes: [] };
  }
  if (engine === 'account_codes') {
    const accountCodes = formula
      .split(/[,\s]+/)
      .map((term) => term.replace(/^-/, ''))
      .filter((term) => term !== '');
    return { tags: [], lineCodes: [], accountCodes: unique(accountCodes) };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

interface ReportExpression {
  readonly xmlid: string | null;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly generatedByLineShortcut: boolean;
  readonly references: References;
}

interface ReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: { en_US: string };
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: string;
  readonly aggregationFormula: string | null;
  readonly expressions: readonly ReportExpression[];
}

function buildExpression(record: XmlRecord): ReportExpression {
  const engine = textField(record, 'engine') ?? '';
  const formula = textField(record, 'formula') ?? '';
  return {
    xmlid: record.id,
    label: textField(record, 'label') ?? '',
    engine,
    formula,
    subformula: textField(record, 'subformula'),
    dateScope: textField(record, 'date_scope') ?? 'strict_range',
    carryoverTarget: textField(record, 'carryover_target'),
    generatedByLineShortcut: false,
    references: referencesFor(engine, formula),
  };
}

function foldability(hasChildren: boolean, engines: readonly string[]): string {
  if (hasChildren) return 'always_unfolded';
  if (engines.some((engine) => engine === 'aggregation' || engine === 'external')) {
    return 'never_unfolded';
  }
  return 'always_unfolded';
}

const lines: ReportLine[] = [];

function buildLine(record: XmlRecord, parentXmlid: string | null): void {
  const expressions: ReportExpression[] = recordsField(record, 'expression_ids').map(
    buildExpression,
  );
  const aggregationFormula = textField(record, 'aggregation_formula');
  if (aggregationFormula !== null) {
    expressions.push({
      xmlid: null,
      label: 'balance',
      engine: 'aggregation',
      formula: aggregationFormula,
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      generatedByLineShortcut: true,
      references: referencesFor('aggregation', aggregationFormula),
    });
  }
  const children = recordsField(record, 'children_ids');
  lines.push({
    xmlid: record.id,
    code: textField(record, 'code'),
    name: { en_US: textField(record, 'name') ?? '' },
    hierarchyLevel: Number(textField(record, 'hierarchy_level') ?? 0),
    parentXmlid,
    sequence: sequences.get(record.id) ?? 0,
    foldability: foldability(
      children.length > 0,
      expressions.map((expression) => expression.engine),
    ),
    aggregationFormula,
    expressions,
  });
  for (const child of children) buildLine(child, record.id);
}

const reportRecord = topRecords[0];
if (!reportRecord) throw new Error('no account.report record in the XML');
for (const line of recordsField(reportRecord, 'line_ids')) buildLine(line, null);

const columns = recordsField(reportRecord, 'column_ids').map((record) => ({
  xmlid: record.id,
  sequence: sequences.get(record.id) ?? 0,
  name: { en_US: textField(record, 'name') ?? '' },
  expressionLabel: textField(record, 'expression_label') ?? '',
  figureType: textField(record, 'figure_type'),
}));

const report = {
  xmlid: reportRecord.id,
  name: { en_US: textField(reportRecord, 'name') ?? '' },
  countryRef: refField(reportRecord, 'country_id'),
  rootReportRef: refField(reportRecord, 'root_report_id'),
  allowForeignVat: evalField(reportRecord, 'allow_foreign_vat') === 'True',
  availabilityCondition: textField(reportRecord, 'availability_condition'),
  sequence: sequences.get(reportRecord.id) ?? 0,
  columns,
  lines,
};

await Bun.write(outFile, JSON.stringify(report, null, 2) + '\n');

// --- pinned counts (fail loudly on drift) -----------------------------------
const count = (actual: number, expected: number, what: string): void => {
  if (actual !== expected) throw new Error(`${what}: expected ${expected}, got ${actual}`);
};
const xmlExpressions = lines.flatMap((line) =>
  line.expressions.filter((expression) => !expression.generatedByLineShortcut),
);
const generatedExpressions = lines.flatMap((line) =>
  line.expressions.filter((expression) => expression.generatedByLineShortcut),
);
count(columns.length, 1, 'columns');
count(lines.length, 28, 'lines');
count(xmlExpressions.length, 19, 'XML expressions');
count(generatedExpressions.length, 4, 'generated aggregation expressions');
count(lines.filter((line) => line.parentXmlid === null).length, 7, 'root lines');
