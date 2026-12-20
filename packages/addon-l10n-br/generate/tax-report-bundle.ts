/**
 * One-off generator for the Brazilian tax report structure.
 *
 * Reads odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_br/data/account_tax_report_data.xml and emits
 * lib/tax-report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-br/generate/tax-report-bundle.ts
 *
 * The XML is parsed into records and fields (no XML library is needed for this
 * regular Odoo data file). Sequence numbers reproduce Odoo's XML loader:
 * `auto_sequence="1"` gives a counter that starts at 0 for each top-level
 * record and advances by 10 for every record whose model has a `sequence`
 * field (odoo/tools/convert.py:626-666). account.report, account.report.line
 * and account.report.column have one; account.report.expression does not
 * (account/models/account_report.py:54,441,1048).
 *
 * Foldability reproduces _compute_foldability
 * (account_report.py:490-502): children => always_unfolded, otherwise an
 * aggregation/external expression => never_unfolded, otherwise
 * always_unfolded. Hierarchy level is the XML value or the parent compute
 * (account_report.py:468-475).
 *
 * Aggregation formulas on lines create an implicit 'balance' aggregation
 * expression through _inverse_aggregation_formula
 * (account_report.py:458,581-582,593-640); it is emitted where the field
 * appears in the record. The generator asserts every expected count.
 */
import { resolve } from 'node:path';

import {
  elements,
  fieldMap,
  fieldsOf,
  nestedRecords,
  parseXml,
  textOf,
  textOfOptional,
  type XmlElement,
} from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const xmlFile = resolve(odooOld, 'addons/l10n_br/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/tax-report-bundle.json');

interface LineNode {
  xmlid: string;
  code: string;
  name: { en_US?: string; pt_BR?: string };
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  expressions: ExpressionNode[];
}

interface ExpressionNode {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: { tags: string[]; lineCodes: string[]; accountCodes: string[] };
}

function translated(
  en: string | undefined,
  pt: string | undefined,
): { en_US?: string; pt_BR?: string } {
  const result: { en_US?: string; pt_BR?: string } = {};
  if (en) result.en_US = en;
  if (pt) result.pt_BR = pt;
  return result;
}

function taxTagReferences(formula: string): string[] {
  // account_account_tag.py:87-95: the tag name is the formula without leading '-'.
  const name = formula.replace(/^-+/, '');
  return name ? [name] : [];
}

function aggregationReferences(formula: string): string[] {
  // account_report.py:972-995: split on operators, drop numeric terms, take line codes.
  const codes: string[] = [];
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (term && !/^([0-9]*[.])?[0-9]*$/.test(term)) {
      const [lineCode] = term.split('.');
      if (lineCode && !codes.includes(lineCode)) codes.push(lineCode);
    }
  }
  return codes;
}

function referencesFor(engine: string, formula: string): ExpressionNode['references'] {
  return {
    tags: engine === 'tax_tags' ? taxTagReferences(formula) : [],
    lineCodes: engine === 'aggregation' ? aggregationReferences(formula) : [],
    accountCodes: [],
  };
}

function expressionNode(
  xmlid: string,
  field: Map<string, string>,
  implicit = false,
): ExpressionNode {
  const engine = field.get('engine') ?? (implicit ? 'aggregation' : '');
  const formula = field.get('formula') ?? '';
  return {
    xmlid,
    label: field.get('label') ?? 'balance',
    engine,
    formula,
    subformula: field.get('subformula') ?? null,
    dateScope: field.get('date_scope') ?? 'strict_range',
    carryoverTarget: field.get('carryover_target') ?? null,
    references: referencesFor(engine, formula),
  };
}

const root = parseXml(await Bun.file(xmlFile).text());
const topRecords = elements(root).flatMap((node) =>
  node.tag === 'record' ? [node] : elements(node).filter((child) => child.tag === 'record'),
);

const reports: {
  xmlid: string;
  name: { en_US?: string; pt_BR?: string };
  countryRef: string;
  rootReportRef: string;
  sequence: number;
  allowForeignVat: boolean;
  availabilityCondition: string | null;
  columns: {
    xmlid: string;
    sequence: number;
    name: { en_US?: string; pt_BR?: string };
    expressionLabel: string;
    figureType: string;
  }[];
  lines: LineNode[];
}[] = [];

for (const top of topRecords) {
  const model = top.attrs.model;
  if (model !== 'account.report') {
    throw new Error(`unexpected top-level model ${model}`);
  }
  let counter = 0;
  const nextSequence = (): number => {
    counter += 10;
    return counter;
  };
  const report = {
    xmlid: top.attrs.id as string,
    name: translated(undefined, undefined),
    countryRef: '',
    rootReportRef: '',
    sequence: nextSequence(),
    allowForeignVat: false,
    availabilityCondition: null as string | null,
    columns: [] as {
      xmlid: string;
      sequence: number;
      name: { en_US?: string; pt_BR?: string };
      expressionLabel: string;
      figureType: string;
    }[],
    lines: [] as LineNode[],
  };
  reports.push(report);

  for (const field of fieldsOf(top)) {
    const name = field.attrs.name;
    if (name === 'name') {
      const fields = fieldMap(top);
      report.name = translated(textOf(field), textOfOptional(fields.get('name@pt')));
    } else if (name === 'country_id') {
      report.countryRef = field.attrs.ref ?? '';
    } else if (name === 'root_report_id') {
      report.rootReportRef = field.attrs.ref ?? '';
    } else if (name === 'allow_foreign_vat') {
      report.allowForeignVat = (field.attrs.eval ?? textOf(field)) === 'True';
    } else if (name === 'availability_condition') {
      report.availabilityCondition = textOf(field);
    } else if (name === 'column_ids' || name === 'line_ids') {
      for (const child of nestedRecords(field)) {
        if (child.attrs.model === 'account.report.column') {
          const vals = fieldMap(child);
          report.columns.push({
            xmlid: child.attrs.id as string,
            sequence: nextSequence(),
            name: translated(textOfOptional(vals.get('name')), textOfOptional(vals.get('name@pt'))),
            expressionLabel: textOf(vals.get('expression_label') as XmlElement),
            figureType: vals.has('figure_type')
              ? textOf(vals.get('figure_type') as XmlElement)
              : 'monetary',
          });
        } else if (child.attrs.model === 'account.report.line') {
          walkLine(child, null, nextSequence);
        } else {
          throw new Error(`unexpected nested model ${child.attrs.model}`);
        }
      }
    }
  }

  function walkLine(record: XmlElement, parent: LineNode | null, sequence: () => number): LineNode {
    const vals = fieldMap(record);
    const expressions: ExpressionNode[] = [];
    const line: LineNode = {
      xmlid: record.attrs.id as string,
      code: vals.has('code') ? textOf(vals.get('code') as XmlElement) : '',
      name: translated(textOfOptional(vals.get('name')), textOfOptional(vals.get('name@pt'))),
      hierarchyLevel: 1,
      parentXmlid: parent?.xmlid ?? null,
      sequence: sequence(),
      foldability: 'always_unfolded',
      expressions,
    };
    const explicitLevel = vals.has('hierarchy_level')
      ? Number(textOf(vals.get('hierarchy_level') as XmlElement))
      : null;
    line.hierarchyLevel =
      explicitLevel ?? (parent ? (parent.hierarchyLevel === 0 ? 3 : parent.hierarchyLevel + 2) : 1);
    report.lines.push(line);
    const children: LineNode[] = [];
    for (const field of fieldsOf(record)) {
      const name = field.attrs.name;
      if (name === 'expression_ids') {
        for (const child of nestedRecords(field)) {
          if (child.attrs.model !== 'account.report.expression') {
            throw new Error(`unexpected nested model ${child.attrs.model}`);
          }
          const expressionVals: Record<string, string> = {};
          for (const [key, value] of fieldMap(child)) expressionVals[key] = textOf(value);
          expressions.push(
            expressionNode(child.attrs.id as string, new Map(Object.entries(expressionVals))),
          );
        }
      } else if (name === 'children_ids') {
        for (const child of nestedRecords(field)) {
          children.push(walkLine(child, line, sequence));
        }
      } else if (name === 'aggregation_formula' || name === 'tax_tags_formula') {
        const engine = name === 'aggregation_formula' ? 'aggregation' : 'tax_tags';
        expressions.push(
          expressionNode(
            `${line.xmlid}_${engine}`,
            new Map([
              ['label', 'balance'],
              ['engine', engine],
              ['formula', textOf(field)],
            ]),
            true,
          ),
        );
      }
    }
    if (children.length) {
      line.foldability = 'always_unfolded';
    } else if (
      expressions.some((expression) => ['aggregation', 'external'].includes(expression.engine))
    ) {
      line.foldability = 'never_unfolded';
    } else {
      line.foldability = 'always_unfolded';
    }
    return line;
  }
}

const counts = {
  reports: reports.length,
  columns: reports.reduce((sum, report) => sum + report.columns.length, 0),
  lines: reports.reduce((sum, report) => sum + report.lines.length, 0),
  expressions: reports.reduce(
    (sum, report) => sum + report.lines.reduce((n, line) => n + line.expressions.length, 0),
    0,
  ),
};
const expected = { reports: 16, columns: 16, lines: 135, expressions: 135 };
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

await Bun.write(
  outFile,
  `${JSON.stringify({ provenance: { odooCommit: '67611077d3ee', xml: 'data/account_tax_report_data.xml' }, counts, reports }, null, 2)}\n`,
);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
