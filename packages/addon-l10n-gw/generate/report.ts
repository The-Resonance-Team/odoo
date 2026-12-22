/**
 * Report half of the l10n_gw generator: reads
 * addons/l10n_gw/data/account_tax_report_data.xml and resolves the values
 * Odoo's XML loader and account.report computes would store.
 */
import { resolve } from 'node:path';

import { translated } from './shared';
import { childElements, parseXml, textOf, type XmlElement } from './xml';

interface XmlRecord {
  readonly xmlid: string;
  readonly model: string;
  readonly values: Record<string, string | boolean>;
  readonly fields: { name: string; records: XmlRecord[] }[];
}

function evalValue(value: string): string | boolean {
  if (value === 'True') return true;
  if (value === 'False') return false;
  return value;
}

function readRecord(element: XmlElement): XmlRecord {
  const values: Record<string, string | boolean> = {};
  const fields: { name: string; records: XmlRecord[] }[] = [];
  for (const field of childElements(element, 'field')) {
    const name = field.attrs['name'] ?? '';
    const nested = childElements(field, 'record');
    if (nested.length > 0) {
      fields.push({ name, records: nested.map(readRecord) });
      continue;
    }
    if (field.attrs['ref'] !== undefined) {
      values[name] = field.attrs['ref'] as string;
      continue;
    }
    if (field.attrs['eval'] !== undefined) {
      values[name] = evalValue(field.attrs['eval'] as string);
      continue;
    }
    values[name] = textOf(field);
  }
  return { xmlid: element.attrs['id'] ?? '', model: element.attrs['model'] ?? '', values, fields };
}

const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);

interface WalkedRecord {
  readonly record: XmlRecord;
  readonly parentLine: string | null;
  readonly sequence: number;
}

export async function reportBundle(
  l10nDir: string,
  odooRev: string,
): Promise<Record<string, unknown>> {
  const text = await Bun.file(resolve(l10nDir, 'data/account_tax_report_data.xml')).text();
  const root = parseXml(text);
  const dataRoot = childElements(root)[0];
  if (!dataRoot) throw new Error('empty report XML');
  const reportRecord = childElements(dataRoot, 'record').map(readRecord)[0];
  if (!reportRecord) throw new Error('no report record');

  // Creation order is Odoo's XML-loader order: a record, then the records nested
  // in its fields in document order (odoo/tools/convert.py:_tag_record).
  const order: WalkedRecord[] = [];
  const autoSequence = dataRoot.attrs['auto_sequence'] === '1';
  let sequence = 0;
  const walk = (record: XmlRecord, parentLine: string | null): void => {
    if (SEQUENCED_MODELS.has(record.model) && autoSequence) sequence += 10;
    const assigned = SEQUENCED_MODELS.has(record.model) ? sequence : 0;
    order.push({ record, parentLine, sequence: assigned });
    for (const field of record.fields) {
      for (const child of field.records) {
        walk(
          child,
          field.name === 'children_ids' && record.model === 'account.report.line'
            ? record.xmlid
            : parentLine,
        );
      }
    }
  };
  walk(reportRecord, null);

  const columns = order.filter((entry) => entry.record.model === 'account.report.column');
  const lineEntries = order.filter((entry) => entry.record.model === 'account.report.line');
  const expressionsOf = (line: XmlRecord): XmlRecord[] =>
    line.fields
      .filter((field) => field.name === 'expression_ids')
      .flatMap((field) => field.records);

  // _compute_hierarchy_level (account_report.py:468-475): an explicit XML value
  // wins; otherwise a child is parent+3 under a level-0 parent (parent+2
  // otherwise) and a root is 1.
  const levels = new Map<string, number>();
  for (const { record, parentLine } of lineEntries) {
    const explicit = record.values['hierarchy_level'];
    if (explicit !== undefined) {
      levels.set(record.xmlid, Number(explicit));
    } else if (parentLine !== null) {
      const parent = levels.get(parentLine);
      if (parent === undefined) throw new Error(`parent line ${parentLine} not seen before child`);
      levels.set(record.xmlid, parent + (parent === 0 ? 3 : 2));
    } else {
      levels.set(record.xmlid, 1);
    }
  }

  const hasChildren = new Set(
    lineEntries.map((entry) => entry.parentLine).filter((p): p is string => p !== null),
  );

  // _compute_foldability (account_report.py:490-502) without groupby.
  const foldability = (line: XmlRecord): string => {
    if (hasChildren.has(line.xmlid)) return 'always_unfolded';
    const engines = expressionsOf(line).map((expression) => expression.values['engine']);
    if (engines.some((engine) => engine === 'aggregation' || engine === 'external'))
      return 'never_unfolded';
    return 'always_unfolded';
  };

  const references = (expression: XmlRecord): Record<string, string[]> => {
    const formula = String(expression.values['formula'] ?? '');
    const engine = expression.values['engine'];
    if (engine === 'tax_tags') return { tags: [formula.trim().replace(/^-+/, '')], lineCodes: [] };
    if (engine === 'aggregation') {
      // _get_aggregation_terms_details (account_report.py:972-995).
      const lineCodes = formula
        .replace(/[\s()]/g, '')
        .split(/[-+/*]/)
        .filter((term) => term !== '' && !/^([0-9]*[.])?[0-9]*$/.test(term))
        .map((term) => term.split('.')[0] as string);
      const other = /if_other_expr_(above|below)\((.+)\.(.+),.+\)/.exec(
        String(expression.values['subformula'] ?? ''),
      );
      if (other?.[2]) lineCodes.push(other[2]);
      return { tags: [], lineCodes: [...new Set(lineCodes)] };
    }
    return { tags: [], lineCodes: [] };
  };

  const lines = lineEntries.map(({ record, parentLine, sequence: seq }) => ({
    xmlid: record.xmlid,
    code: String(record.values['code'] ?? ''),
    name: translated(String(record.values['name'] ?? ''), String(record.values['name@fr'] ?? '')),
    hierarchyLevel: levels.get(record.xmlid) as number,
    parentXmlid: parentLine,
    sequence: seq,
    foldability: foldability(record),
    expressions: expressionsOf(record).map((expression) => ({
      xmlid: expression.xmlid,
      label: String(expression.values['label'] ?? ''),
      engine: String(expression.values['engine'] ?? ''),
      formula: String(expression.values['formula'] ?? ''),
      subformula: expression.values['subformula'] ? String(expression.values['subformula']) : null,
      dateScope: String(expression.values['date_scope'] ?? 'strict_range'),
      carryoverTarget: expression.values['carryover_target']
        ? String(expression.values['carryover_target'])
        : null,
      references: references(expression),
    })),
  }));

  const lineCodes = new Set(lines.map((line) => line.code));
  for (const line of lines) {
    for (const expression of line.expressions) {
      for (const code of expression.references.lineCodes) {
        if (!lineCodes.has(code))
          throw new Error(`aggregation references unknown line code ${code}`);
      }
    }
  }
  const expressionCount = lines.reduce((n, line) => n + line.expressions.length, 0);
  if (columns.length !== 2) throw new Error(`columns: expected 2, got ${columns.length}`);
  if (lines.length !== 14) throw new Error(`lines: expected 14, got ${lines.length}`);
  if (expressionCount !== 21) throw new Error(`expressions: expected 21, got ${expressionCount}`);

  return {
    provenance: { odoo: odooRev, source: 'addons/l10n_gw/data/account_tax_report_data.xml' },
    report: {
      xmlid: reportRecord.xmlid,
      name: translated(
        String(reportRecord.values['name'] ?? ''),
        String(reportRecord.values['name@fr'] ?? ''),
      ),
      rootReportRef: String(reportRecord.values['root_report_id'] ?? ''),
      countryRef: String(reportRecord.values['country_id'] ?? ''),
      allowForeignVat: reportRecord.values['allow_foreign_vat'] === true,
      availabilityCondition: String(reportRecord.values['availability_condition'] ?? ''),
      sequence: order.find((entry) => entry.record === reportRecord)?.sequence ?? 0,
    },
    columns: columns.map(({ record, sequence: seq }) => ({
      xmlid: record.xmlid,
      name: translated(String(record.values['name'] ?? ''), String(record.values['name@fr'] ?? '')),
      expressionLabel: String(record.values['expression_label'] ?? ''),
      figureType: String(record.values['figure_type'] ?? 'monetary'),
      sequence: seq,
    })),
    lines,
  };
}
