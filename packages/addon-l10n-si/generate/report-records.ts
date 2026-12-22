// Record model and reference extraction for the one-off l10n_si report generator.
//
// Odoo XML records are nested <record> elements holding <field> elements.
// The helpers here reproduce the Odoo semantics the generator records:
// _get_tax_tags_domain (account_account_tag.py:87-95),
// _get_aggregation_terms_details (account_report.py:969-992) and
// _compute_foldability (account_report.py:490-502).

import type { XmlNode } from './support';

export interface FieldValue {
  readonly text: string | null;
  readonly ref: string | null;
  readonly records: readonly OdooRecord[];
}

export interface OdooRecord {
  readonly xmlid: string;
  readonly model: string;
  readonly fields: ReadonlyMap<string, FieldValue>;
}

/** One <record> element and its fields, recursively. */
export function parseRecord(node: XmlNode): OdooRecord {
  const fields = new Map<string, FieldValue>();
  for (const field of node.children) {
    if (field.tag !== 'field') continue;
    fields.set(field.attrs.name as string, {
      text: field.children.some((c) => c.tag === 'record') ? null : field.text,
      ref: field.attrs.ref ?? null,
      records: field.children.filter((c) => c.tag === 'record').map(parseRecord),
    });
  }
  return { xmlid: node.attrs.id as string, model: node.attrs.model as string, fields };
}

export interface TranslatedText {
  readonly en_US: string;
  readonly sl?: string;
}

export interface Expression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly references: {
    readonly tags: readonly string[];
    readonly lineCodes: readonly string[];
    readonly accountCodes: readonly string[];
  };
}

export interface Line {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: TranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  readonly expressions: readonly Expression[];
}

export interface Column {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly expressionLabel: string;
  readonly sequence: number;
}

export interface Report {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly sequence: number;
  readonly columns: readonly Column[];
  readonly lines: readonly Line[];
}

/** Translated field: the base field text plus its `@sl` variant. */
export function translated(record: OdooRecord, field: string): TranslatedText {
  const base = record.fields.get(field)?.text ?? '';
  const sl = record.fields.get(`${field}@sl`)?.text;
  return sl ? { en_US: base, sl } : { en_US: base };
}

export function integer(record: OdooRecord, field: string): number | null {
  const text = record.fields.get(field)?.text;
  if (text === undefined || text === null || text.trim() === '') return null;
  return Number(text.trim());
}

/** _get_tax_tags_domain: the tag name is formula.lstrip('-'). */
function taxTagReferences(formula: string): string[] {
  return [formula.replace(/^-+/, '')];
}

/** _get_aggregation_terms_details: line codes before the first dot, in formula order. */
function aggregationReferences(formula: string): string[] {
  const terms = formula.replace(/[\s()]/g, '').split(/[-+/*]/);
  const codes: string[] = [];
  for (const term of terms) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const [code] = term.split('.');
    if (code && !codes.includes(code)) codes.push(code);
  }
  return codes;
}

/** ACCOUNT_CODES_ENGINE_TERM_REGEX (account_report.py:30-35) term extraction. */
function accountCodeReferences(formula: string): string[] {
  const codes: string[] = [];
  for (const term of formula.split(',')) {
    const match = /^\s*(\d[\d\s]*)\s*$/.exec(term);
    if (!match) continue;
    for (const code of (match[1] as string).split(/\s+/)) {
      if (code && !codes.includes(code)) codes.push(code);
    }
  }
  return codes;
}

/** One expression record with its verbatim formula and what the formula reads. */
export function expressionOf(record: OdooRecord): Expression {
  const formula = record.fields.get('formula')?.text ?? '';
  const engine = record.fields.get('engine')?.text ?? '';
  return {
    xmlid: record.xmlid,
    label: record.fields.get('label')?.text ?? '',
    engine,
    formula,
    subformula: record.fields.get('subformula')?.text ?? null,
    references: {
      tags: engine === 'tax_tags' ? taxTagReferences(formula) : [],
      lineCodes: engine === 'aggregation' ? aggregationReferences(formula) : [],
      accountCodes: engine === 'account_codes' ? accountCodeReferences(formula) : [],
    },
  };
}

/** _compute_foldability with no groupby set. */
export function foldabilityOf(
  hasChildren: boolean,
  expressions: readonly Expression[],
): 'always_unfolded' | 'never_unfolded' | 'foldable' {
  if (hasChildren) return 'always_unfolded';
  if (expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')) {
    return 'never_unfolded';
  }
  return 'always_unfolded';
}
