/**
 * One-off generator for the Tanzania (l10n_tz_account) tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20) data/account_tax_report_data.xml and
 * emits lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-tz-account/generate/report.ts
 *
 * ODOO_OLD defaults to a sibling checkout ../odoo-old of the repository.
 *
 * Odoo semantics reproduced here:
 * - Root <odoo auto_sequence="1">: every record of a model with a sequence
 *   field gets the next multiple of 10, depth-first in document order
 *   (odoo/tools/convert.py:661-666, :472-475). account.report.expression has
 *   no sequence field, so expressions do not consume a number.
 * - Fields are applied in document order, so a repeated field name keeps the
 *   LAST value (convert.py:477-478 res[f_name] = f_val). The taxable-supplies
 *   amount expression sets engine twice (external, then tax_tags).
 * - Text fields keep the XML text verbatim (convert.py:150, :162-163).
 * - hierarchy_level is a stored recursive compute: an explicit XML value wins,
 *   otherwise child = parent + (3 when parent is 0, else 2)
 *   (addons/account/models/account_report.py:426-430, :469-476).
 * - foldability is _compute_foldability (account_report.py:489-502):
 *   children => always_unfolded; else aggregation/external => never_unfolded;
 *   else always_unfolded (no line sets groupby).
 * - date_scope defaults to strict_range and figure_type of a column defaults
 *   to monetary (account_report.py:694-706, :1048-1065).
 * - References follow the model code: tax_tags formulas name a tag after
 *   lstrip('-') (account_account_tag.py:87-95); aggregation formulas are
 *   sums of line_code.expression_label terms (account_report.py:972-995).
 *
 * The generator asserts the expected counts, sequences and cross-references
 * and fails loudly on drift. Data lives in lib/report-bundle.json (generated
 * deployment data, not linted source); lib/report.ts is its typed surface.
 */
import { resolve } from 'node:path';

import { childrenNamed, parseXml, textOf, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOld, 'addons/l10n_tz_account/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');
const MODULE = 'l10n_tz_account';

type FieldValue = string | number | boolean;

interface RecordNode {
  readonly xmlid: string;
  readonly model: string;
  readonly fields: ReadonlyMap<string, FieldValue>;
  readonly children: ReadonlyMap<string, readonly RecordNode[]>;
  readonly sequence: number | null;
}

const SEQUENCE_MODELS = new Set(['account.report', 'account.report.column', 'account.report.line']);

function evalValue(text: string): FieldValue {
  if (text === 'True') return true;
  if (text === 'False') return false;
  const number = Number(text);
  if (text.trim() !== '' && Number.isFinite(number)) return number;
  return text;
}

function parseRecords(root: XmlElement): RecordNode[] {
  let sequence = 0;
  const parseRecord = (element: XmlElement): RecordNode => {
    const model = element.attributes.model ?? '';
    const id = element.attributes.id ?? '';
    const assigned = SEQUENCE_MODELS.has(model) ? (sequence += 10) : null;
    const fields = new Map<string, FieldValue>();
    const children = new Map<string, RecordNode[]>();
    for (const field of childrenNamed(element, 'field')) {
      const name = field.attributes.name ?? '';
      const nested = childrenNamed(field, 'record');
      if (nested.length > 0) {
        children.set(name, nested.map(parseRecord));
        continue;
      }
      const ref = field.attributes.ref;
      if (ref !== undefined) {
        fields.set(name, ref);
        continue;
      }
      const evaluated = field.attributes.eval;
      // Document order: a later field with the same name overwrites.
      fields.set(name, evaluated === undefined ? textOf(field) : evalValue(evaluated));
    }
    return { xmlid: `${MODULE}.${id}`, model, fields, children, sequence: assigned };
  };
  return childrenNamed(root, 'record').map(parseRecord);
}

const textField = (node: RecordNode, name: string): string => {
  const value = node.fields.get(name);
  return typeof value === 'string' ? value : '';
};

const optionalTextField = (node: RecordNode, name: string): string | null => {
  const value = node.fields.get(name);
  return typeof value === 'string' && value !== '' ? value : null;
};

interface ReferencesOut {
  readonly tags: string[];
  readonly lineCodes: string[];
  readonly accountCodes: string[];
}

/** What a formula reads, following the model code (see header citations). */
function referencesOf(engine: string, formula: string): ReferencesOut {
  if (engine === 'tax_tags') {
    // _get_tax_tags_domain: formula.lstrip('-'), country-scoped.
    const tag = formula.replace(/^-+/, '');
    return { tags: tag ? [tag] : [], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    // _get_aggregation_terms_details: strip whitespace and parentheses,
    // split on the arithmetic operators, skip numeric terms.
    const lineCodes: string[] = [];
    for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const lineCode = term.split('.')[0] ?? '';
      if (lineCode && !lineCodes.includes(lineCode)) lineCodes.push(lineCode);
    }
    return { tags: [], lineCodes, accountCodes: [] };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

interface ExpressionOut {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: ReferencesOut;
}

interface LineOut {
  readonly xmlid: string;
  readonly code: string;
  readonly name: string;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: string;
  readonly expressions: ExpressionOut[];
}

interface ColumnOut {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: string;
  readonly expressionLabel: string;
  readonly figureType: string;
}

const root = parseXml(await Bun.file(sourceFile).text());
const records = parseRecords(root);
if (records.length !== 1) throw new Error(`expected one report record, got ${records.length}`);
const reportRecord = records[0] as RecordNode;
if (reportRecord.model !== 'account.report')
  throw new Error(`unexpected model ${reportRecord.model}`);

const columns: ColumnOut[] = (reportRecord.children.get('column_ids') ?? []).map((column) => ({
  xmlid: column.xmlid,
  sequence: column.sequence ?? 0,
  name: textField(column, 'name'),
  expressionLabel: textField(column, 'expression_label'),
  figureType: textField(column, 'figure_type') || 'monetary',
}));

const lines: LineOut[] = [];
const toExpression = (node: RecordNode): ExpressionOut => {
  const engine = textField(node, 'engine');
  const formula = textField(node, 'formula');
  return {
    xmlid: node.xmlid,
    label: textField(node, 'label'),
    engine,
    formula,
    subformula: optionalTextField(node, 'subformula'),
    dateScope: textField(node, 'date_scope') || 'strict_range',
    carryoverTarget: optionalTextField(node, 'carryover_target'),
    references: referencesOf(engine, formula),
  };
};

const visitLine = (node: RecordNode, parentXmlid: string | null, parentLevel: number): void => {
  const explicit = node.fields.get('hierarchy_level');
  const hierarchyLevel =
    typeof explicit === 'number' || typeof explicit === 'string'
      ? Number(explicit)
      : parentXmlid === null
        ? 0
        : parentLevel + (parentLevel === 0 ? 3 : 2);
  const expressions = (node.children.get('expression_ids') ?? []).map(toExpression);
  const children = node.children.get('children_ids') ?? [];
  const foldability = children.length
    ? 'always_unfolded'
    : expressions.some((expression) => ['aggregation', 'external'].includes(expression.engine))
      ? 'never_unfolded'
      : 'always_unfolded';
  lines.push({
    xmlid: node.xmlid,
    code: textField(node, 'code'),
    name: textField(node, 'name'),
    hierarchyLevel,
    parentXmlid,
    sequence: node.sequence ?? 0,
    foldability,
    expressions,
  });
  for (const child of children) visitLine(child, node.xmlid, hierarchyLevel);
};

for (const line of reportRecord.children.get('line_ids') ?? []) visitLine(line, null, 0);

const report = {
  xmlid: reportRecord.xmlid,
  name: textField(reportRecord, 'name'),
  countryRef: textField(reportRecord, 'country_id'),
  rootReportRef: textField(reportRecord, 'root_report_id'),
  sequence: reportRecord.sequence ?? 0,
  allowForeignVat: reportRecord.fields.get('allow_foreign_vat') === true,
  availabilityCondition: textField(reportRecord, 'availability_condition'),
  columns,
  lines,
};

const expressions = lines.flatMap((line) => line.expressions);
const lineCodes = new Set(lines.map((line) => line.code));
const expressionLabels = new Set(expressions.map((expression) => expression.label));
const tagNames = new Set(expressions.flatMap((expression) => expression.references.tags));

if (report.sequence !== 10) throw new Error(`report sequence ${report.sequence}`);
if (columns.length !== 3 || columns.map((c) => c.sequence).join(',') !== '20,30,40') {
  throw new Error('column drift');
}
if (lines.length !== 19) throw new Error(`line drift: ${lines.length}`);
if (expressions.length !== 30) throw new Error(`expression drift: ${expressions.length}`);
if (
  lines.map((line) => line.sequence).join(',') !==
  Array.from({ length: 19 }, (_, i) => 50 + i * 10).join(',')
) {
  throw new Error('line sequence drift');
}
if (lines.filter((line) => line.hierarchyLevel === 0).length !== 4)
  throw new Error('level-0 drift');
if (lines.filter((line) => line.parentXmlid !== null && line.hierarchyLevel !== 3).length !== 0) {
  throw new Error('child hierarchy level drift');
}
if (tagNames.size !== 17) throw new Error(`tag reference drift: ${tagNames.size}`);
for (const expression of expressions) {
  for (const lineCode of expression.references.lineCodes) {
    if (!lineCodes.has(lineCode)) throw new Error(`dangling aggregation line ${lineCode}`);
  }
  if (expression.carryoverTarget) {
    const [lineCode, label] = expression.carryoverTarget.split('.');
    if (!lineCodes.has(lineCode ?? '') || !expressionLabels.has(label ?? '')) {
      throw new Error(`dangling carryover target ${expression.carryoverTarget}`);
    }
  }
}

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(
  `wrote ${outFile}\n${JSON.stringify(
    {
      columns: columns.length,
      lines: lines.length,
      expressions: expressions.length,
      tagNames: [...tagNames].sort(),
    },
    null,
    2,
  )}\n`,
);
