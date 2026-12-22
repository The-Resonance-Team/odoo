/**
 * One-off generator for the Croatia-Kuna (l10n_hr_kuna) PDV tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_hr_kuna/data/account_tax_report_data.xml and emits lib/report.json.
 * Run from the repository root:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-hr-kuna/generate/report.ts
 *
 * The XML declares one account.report, one account.report.column, 81
 * account.report.line and 58 account.report.expression records. No sequence is
 * set, so `sequence` reproduces Odoo's XML-loader auto_sequence counter
 * (odoo/tools/convert.py:628, :662-666): one counter shared by every record of
 * the file whose model has a sequence field, in depth-first document order.
 * `hierarchyLevel` is the effective value: the XML value when set, else
 * _compute_hierarchy_level (account_report.py:468-475). `foldability`
 * reproduces _compute_foldability (account_report.py:490-502) with no groupby.
 * 23 report lines use the `aggregation_formula` shortcut instead of an
 * expression record; Odoo's _inverse_aggregation_formula
 * (account_report.py:581-609) turns each into a balance aggregation
 * expression, recorded here with a null xmlid because the ORM-created
 * expression has no XML id. `references` follows the engine code: tax_tags
 * names a tag with the leading '-' stripped (account_account_tag.py:87-95),
 * aggregation sums line_code.expression_label terms
 * (account_report.py:972-995), and account_codes names account code prefixes
 * (ACCOUNT_CODES_ENGINE_TERM_REGEX, account_report.py:30-35).
 */
import { resolve } from 'node:path';

import {
  accountCodePrefixes,
  aggregationLineCodes,
  fieldsOf,
  findRecord,
  splitTagNames,
  translated,
  type ReportColumn,
  type ReportHeader,
  type ReportLine,
} from './report-model';
import { parseXml, type XmlNode } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOldRoot = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOldRoot, 'addons/l10n_hr_kuna');
const outFile = resolve(generatorDir, '../lib/report.json');

const source = await Bun.file(resolve(l10nDir, 'data/account_tax_report_data.xml')).text();
const document = parseXml(source);

const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);

const lines: ReportLine[] = [];
const columns: ReportColumn[] = [];
let sequenceCounter = 0;

function nextSequence(model: string): number | null {
  if (!SEQUENCED_MODELS.has(model)) return null;
  sequenceCounter += 10;
  return sequenceCounter;
}

function walk(record: XmlNode, parentLine: ReportLine | null): void {
  const model = record.attrs['model'] ?? '';
  const xmlid = record.attrs['id'] ?? '';
  const fields = fieldsOf(record);
  const sequence = nextSequence(model);

  if (model === 'account.report') {
    // The header is read before the walk; the sequence is still consumed here
    // so the shared counter stays in document order.
  } else if (model === 'account.report.column') {
    columns.push({
      xmlid,
      sequence: sequence ?? 0,
      name: translated(fields),
      expressionLabel: (fields.get('expression_label')?.text ?? '').trim(),
      figureType: 'monetary',
    });
  } else if (model === 'account.report.line') {
    const explicitLevel = fields.get('hierarchy_level')?.text?.trim();
    const hierarchyLevel =
      explicitLevel != null
        ? Number(explicitLevel)
        : parentLine
          ? parentLine.hierarchyLevel + (parentLine.hierarchyLevel === 0 ? 3 : 2)
          : 1;
    const line: ReportLine = {
      xmlid,
      code: (fields.get('code')?.text ?? '').trim(),
      name: translated(fields),
      hierarchyLevel,
      parentXmlid: parentLine?.xmlid ?? null,
      sequence: sequence ?? 0,
      foldability: 'always_unfolded',
      expressions: [],
    };
    lines.push(line);
    for (const expression of fields.get('expression_ids')?.records ?? []) {
      const exprFields = fieldsOf(expression);
      const engine = (exprFields.get('engine')?.text ?? '').trim();
      const formula = exprFields.get('formula')?.text ?? '';
      line.expressions.push({
        xmlid: expression.attrs['id'] ?? '',
        label: (exprFields.get('label')?.text ?? '').trim(),
        engine,
        formula,
        subformula: exprFields.get('subformula')?.text?.trim() || null,
        dateScope: (exprFields.get('date_scope')?.text ?? 'strict_range').trim(),
        carryoverTarget: exprFields.get('carryover_target')?.text?.trim() || null,
        references: {
          tags: engine === 'tax_tags' ? splitTagNames(formula) : [],
          lineCodes: engine === 'aggregation' ? aggregationLineCodes(formula) : [],
          accountCodes: engine === 'account_codes' ? accountCodePrefixes(formula) : [],
        },
      });
    }
    const aggregationFormula = fields.get('aggregation_formula')?.text ?? '';
    if (aggregationFormula.trim() !== '') {
      // Odoo's inverse creates (or replaces the XML balance expression with)
      // one aggregation expression; it has no XML id.
      const formula = aggregationFormula.replace(/^[ \t\n]+/, '');
      const synthesized = {
        xmlid: null,
        label: 'balance',
        engine: 'aggregation',
        formula,
        subformula: null,
        dateScope: 'strict_range',
        carryoverTarget: null,
        references: {
          tags: [],
          lineCodes: aggregationLineCodes(formula),
          accountCodes: [],
        },
      };
      const balanceIndex = line.expressions.findIndex((expr) => expr.label === 'balance');
      if (balanceIndex >= 0) line.expressions[balanceIndex] = synthesized;
      else line.expressions.push(synthesized);
    }
    for (const child of fields.get('children_ids')?.records ?? []) {
      walk(child, line);
    }
    return;
  }

  for (const field of fields.values()) {
    for (const child of field.records) walk(child, parentLine);
  }
}

const reportRecord = findRecord(document, 'account.report');
if (!reportRecord) throw new Error('no account.report record in the HR Kuna report XML');
const reportFields = fieldsOf(reportRecord);
const header: ReportHeader = {
  xmlid: reportRecord.attrs['id'] ?? '',
  name: translated(reportFields),
  rootReportRef: reportFields.get('root_report_id')?.ref ?? '',
  countryRef: reportFields.get('country_id')?.ref ?? '',
  allowForeignVat: reportFields.get('allow_foreign_vat')?.eval === 'True',
  availabilityCondition: (reportFields.get('availability_condition')?.text ?? '').trim(),
  sequence: 10,
};

for (const odoo of document.children.filter((node) => node.name === 'odoo')) {
  for (const record of odoo.children.filter((node) => node.name === 'record')) {
    walk(record, null);
  }
}

for (const line of lines) {
  const hasChildren = lines.some((candidate) => candidate.parentXmlid === line.xmlid);
  const aggregates = line.expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  line.foldability = hasChildren
    ? 'always_unfolded'
    : aggregates
      ? 'never_unfolded'
      : 'always_unfolded';
}

const expressions = lines.flatMap((line) => line.expressions);
const tagReferences = new Set(expressions.flatMap((expression) => expression.references.tags));
const lineCodeReferences = new Set(
  expressions.flatMap((expression) => expression.references.lineCodes),
);
const accountCodeReferences = new Set(
  expressions.flatMap((expression) => expression.references.accountCodes),
);

const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
  taxTagReferences: tagReferences.size,
  aggregationLineReferences: lineCodeReferences.size,
  accountCodeReferences: accountCodeReferences.size,
};

const expected: Partial<Record<keyof typeof counts, number>> = {
  reports: 1,
  columns: 1,
  lines: 81,
  expressions: 81,
  taxTagReferences: 32,
  aggregationLineReferences: 62,
  accountCodeReferences: 0,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const lineCodes = new Set(lines.map((line) => line.code));
for (const expression of expressions) {
  for (const code of expression.references.lineCodes) {
    if (!lineCodes.has(code)) {
      throw new Error(`dangling aggregation line code: ${expression.xmlid} -> ${code}`);
    }
  }
}

const output = {
  provenance: {
    module: 'l10n_hr_kuna',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  report: {
    ...header,
    columns,
    lines,
  },
};

await Bun.write(outFile, `${JSON.stringify(output, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
