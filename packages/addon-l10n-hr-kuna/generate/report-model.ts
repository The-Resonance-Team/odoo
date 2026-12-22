/** Typed report records and XML field helpers shared by generate/report.ts. */
import type { XmlNode } from './xml';

export interface TranslatedText {
  en_US?: string;
  hr_HR?: string;
}

export interface FieldValue {
  readonly text: string | null;
  /** many2one xmlid when the field uses ref="...". */
  readonly ref: string | null;
  /** Raw eval attribute (booleans in this file). */
  readonly eval: string | null;
  readonly records: readonly XmlNode[];
}

export function fieldsOf(record: XmlNode): Map<string, FieldValue> {
  const fields = new Map<string, FieldValue>();
  for (const child of record.children) {
    if (child.name !== 'field') continue;
    const name = child.attrs['name'];
    if (!name) continue;
    const records = child.children.filter((node) => node.name === 'record');
    // Keep field text verbatim: formulas can carry meaningful trailing spaces.
    fields.set(name, {
      text: records.length === 0 ? child.text : null,
      ref: child.attrs['ref'] ?? null,
      eval: child.attrs['eval'] ?? null,
      records,
    });
  }
  return fields;
}

export function translated(fields: Map<string, FieldValue>): TranslatedText {
  const out: TranslatedText = {};
  const base = (fields.get('name')?.text ?? '').trim();
  const hr = (fields.get('name@hr')?.text ?? '').trim();
  if (base) out.en_US = base;
  if (hr) out.hr_HR = hr;
  return out;
}

/**
 * A tax_tags formula is one tag name, not a whitespace-separated list:
 * _get_tax_tags_domain matches name = formula.lstrip('-')
 * (account_account_tag.py:87-95). Kuna tag names contain spaces, so splitting
 * them would invent tags that do not exist.
 */
export function splitTagNames(formula: string): readonly string[] {
  const name = formula.replace(/^-+/, '');
  return name === '' ? [] : [name];
}

export function aggregationLineCodes(formula: string): readonly string[] {
  const codes: string[] = [];
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (term === '' || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const [code] = term.split('.');
    if (code && !codes.includes(code)) codes.push(code);
  }
  return codes;
}

// This file only contains plain prefixes ("1407", "-2407"): the optional
// excluded-prefix group and trailing balance character of Odoo's regex are not
// represented because no formula here uses them.
export function accountCodePrefixes(formula: string): readonly string[] {
  const prefixes: string[] = [];
  for (const term of formula.split(/(?=[+-])/)) {
    const prefix = /^[+-]?([A-Za-z\d.]+)/.exec(term.trim())?.[1];
    if (prefix && !prefixes.includes(prefix)) prefixes.push(prefix);
  }
  return prefixes;
}

export interface ReportExpression {
  /** XML id, or null for an expression Odoo creates from a formula shortcut. */
  xmlid: string | null;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: {
    tags: readonly string[];
    lineCodes: readonly string[];
    accountCodes: readonly string[];
  };
}

export interface ReportLine {
  xmlid: string;
  code: string;
  name: TranslatedText;
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  expressions: ReportExpression[];
}

export interface ReportColumn {
  xmlid: string;
  sequence: number;
  name: TranslatedText;
  expressionLabel: string;
  figureType: string;
}

export interface ReportHeader {
  xmlid: string;
  name: TranslatedText;
  rootReportRef: string;
  countryRef: string;
  allowForeignVat: boolean;
  availabilityCondition: string;
  sequence: number;
}

export function findRecord(node: XmlNode, model: string): XmlNode | null {
  if (node.name === 'record' && node.attrs['model'] === model) return node;
  for (const child of node.children) {
    const found = findRecord(child, model);
    if (found) return found;
  }
  return null;
}
