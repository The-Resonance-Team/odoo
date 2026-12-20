// Pure shape helpers over the verbatim XML records of lib/report.ts.
//
// The report engine itself (formula evaluation, options, rendering) is not
// ported: these helpers only read the data Odoo's XML loader would create.
// Odoo's convert.py processes a record's fields in document order and tags
// nested one2many records immediately (odoo/tools/convert.py:410-473), so a
// depth-first walk of the stored tree is the loader's creation order.
import { IT_TAX_REPORT_DATA, type ItXmlField, type ItXmlRecord, type ItXmlValue } from './report';

/** Odoo models whose records get an automatic sequence from the XML loader. */
export const IT_REPORT_SEQUENCE_MODELS: readonly string[] = [
  'account.report',
  'account.report.column',
  'account.report.line',
];

/** The value of one field, or null when the record does not set it. */
export function xmlFieldValue(record: ItXmlRecord, name: string): ItXmlValue | null {
  return record.fields.find((field: ItXmlField) => field.name === name)?.value ?? null;
}

/** A text= field value, or null. */
export function xmlTextField(record: ItXmlRecord, name: string): string | null {
  const value = xmlFieldValue(record, name);
  return value?.kind === 'text' ? value.value : null;
}

/** A ref= field value (the referenced xmlid), or null. */
export function xmlRefField(record: ItXmlRecord, name: string): string | null {
  const value = xmlFieldValue(record, name);
  return value?.kind === 'ref' ? value.value : null;
}

/** An eval= field value (the raw Python expression), or null. */
export function xmlEvalField(record: ItXmlRecord, name: string): string | null {
  const value = xmlFieldValue(record, name);
  return value?.kind === 'eval' ? value.value : null;
}

/** The nested records of a one2many field, in document order. */
export function xmlNestedRecords(record: ItXmlRecord, name: string): readonly ItXmlRecord[] {
  const value = xmlFieldValue(record, name);
  return value?.kind === 'records' ? value.value : [];
}

/** One record followed by all its nested records, depth-first in document order. */
export function flattenReportRecord(record: ItXmlRecord): readonly ItXmlRecord[] {
  const out: ItXmlRecord[] = [record];
  for (const field of record.fields) {
    if (field.value.kind !== 'records') continue;
    for (const child of field.value.value) out.push(...flattenReportRecord(child));
  }
  return out;
}

const recordsOfModel = (report: ItXmlRecord, model: string): readonly ItXmlRecord[] =>
  flattenReportRecord(report).filter((record) => record.model === model);

export function reportColumns(report: ItXmlRecord): readonly ItXmlRecord[] {
  return recordsOfModel(report, 'account.report.column');
}

export function reportLines(report: ItXmlRecord): readonly ItXmlRecord[] {
  return recordsOfModel(report, 'account.report.line');
}

export function reportExpressions(report: ItXmlRecord): readonly ItXmlRecord[] {
  return recordsOfModel(report, 'account.report.expression');
}

export function reportLineCode(line: ItXmlRecord): string | null {
  return xmlTextField(line, 'code');
}

export function expressionEngine(expression: ItXmlRecord): string | null {
  return xmlTextField(expression, 'engine');
}

export function expressionFormula(expression: ItXmlRecord): string | null {
  return xmlTextField(expression, 'formula');
}

/**
 * Odoo's tax-tag formula normalization: account.report.expression
 * _get_tax_tags_domain strips leading '-' characters (account_account_tag.py:
 * 87-95). XML text is trimmed first because Odoo's field converter does not
 * keep indentation around a one-line formula.
 */
export function normalizeTaxTagFormula(formula: string): string {
  return formula.trim().replace(/^-+/, '');
}

/** Distinct tax tag names read by this report's tax_tags expressions, in order. */
export function reportTaxTagNames(report: ItXmlRecord): readonly string[] {
  const names = new Set<string>();
  for (const expression of reportExpressions(report)) {
    if (expressionEngine(expression) !== 'tax_tags') continue;
    const formula = expressionFormula(expression);
    if (formula === null) continue;
    names.add(normalizeTaxTagFormula(formula));
  }
  return [...names];
}

/**
 * Section report xmlids of an annual container, read from the
 * `section_report_ids` eval expression and normalized like the bundle's own
 * xmlids (the l10n_it. prefix is stripped).
 */
export function sectionReportXmlids(report: ItXmlRecord): readonly string[] {
  const expression = xmlEvalField(report, 'section_report_ids');
  if (expression === null) return [];
  const refs: string[] = [];
  for (const match of expression.matchAll(/ref\('([^']+)'\)/g)) {
    refs.push(match[1].replace(/^l10n_it\./, ''));
  }
  return refs;
}

export interface ItReportSequence {
  readonly xmlid: string;
  readonly model: string;
  readonly sequence: number;
  /** explicit: the XML sets sequence; auto: the loader counter assigned it. */
  readonly source: 'explicit' | 'auto';
}

/**
 * Sequence values Odoo's XML loader assigns to one document. A document with
 * auto_sequence="1" shares one counter across every record whose model has a
 * sequence field: each unset sequence takes the next multiple of 10, while an
 * explicit sequence neither consumes nor advances the counter
 * (odoo/tools/convert.py:628, :662-666). Records of other models get nothing.
 */
export function reportSequences(report: ItXmlRecord): readonly ItReportSequence[] {
  const out: ItReportSequence[] = [];
  let counter = 0;
  for (const record of flattenReportRecord(report)) {
    if (!IT_REPORT_SEQUENCE_MODELS.includes(record.model)) continue;
    const explicit = xmlTextField(record, 'sequence');
    if (explicit !== null) {
      out.push({
        xmlid: record.xmlid,
        model: record.model,
        sequence: Number.parseInt(explicit, 10),
        source: 'explicit',
      });
    } else {
      counter += 10;
      out.push({ xmlid: record.xmlid, model: record.model, sequence: counter, source: 'auto' });
    }
  }
  return out;
}

/** The monthly report, the only one whose carryover override l10n_it defines. */
export const IT_MONTHLY_VAT_REPORT: ItXmlRecord = IT_TAX_REPORT_DATA.monthly;
