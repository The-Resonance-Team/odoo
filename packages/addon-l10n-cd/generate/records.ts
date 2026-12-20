/** Odoo XML record tree helpers shared by the l10n_cd generators. */
import { elements, textOf, type XmlElement } from './xml';

export interface FieldValue {
  readonly text: string | null;
  readonly evalValue: string | null;
  readonly ref: string | null;
  readonly records: readonly RecordNode[];
}

export interface RecordNode {
  readonly xmlid: string;
  readonly model: string;
  readonly fields: ReadonlyMap<string, FieldValue>;
}

export interface TranslatedText {
  readonly en_US?: string;
  readonly fr?: string;
}

export function fieldValue(el: XmlElement): FieldValue {
  const recordEls = elements(el).filter((child) => child.tag === 'record');
  return {
    text: recordEls.length > 0 ? null : textOf(el),
    evalValue: el.attrs.eval ?? null,
    ref: el.attrs.ref ?? null,
    records: recordEls.map(recordNode),
  };
}

export function recordNode(el: XmlElement): RecordNode {
  const fields = new Map<string, FieldValue>();
  for (const child of elements(el)) {
    if (child.tag !== 'field') continue;
    const name = child.attrs.name;
    if (name) fields.set(name, fieldValue(child));
  }
  return { xmlid: el.attrs.id ?? '', model: el.attrs.model ?? '', fields };
}

export function findRecord(el: XmlElement, model: string): RecordNode | null {
  if (el.tag === 'record' && el.attrs.model === model) return recordNode(el);
  for (const child of elements(el)) {
    const found = findRecord(child, model);
    if (found) return found;
  }
  return null;
}

export function textOfField(fields: ReadonlyMap<string, FieldValue>, name: string): string | null {
  const value = fields.get(name);
  if (!value) return null;
  if (value.evalValue !== null) return value.evalValue;
  return value.text || null;
}

export function textOrNull(value: FieldValue | undefined): string | null {
  if (!value) return null;
  const raw = value.evalValue ?? value.text;
  if (raw === null || raw === '' || raw === 'False') return null;
  return raw;
}

export function refOf(fields: ReadonlyMap<string, FieldValue>, name: string): string | null {
  return fields.get(name)?.ref ?? null;
}

export function boolOf(fields: ReadonlyMap<string, FieldValue>, name: string): boolean | null {
  const raw = textOfField(fields, name);
  if (raw === 'True' || raw === '1') return true;
  if (raw === 'False' || raw === '0') return false;
  return null;
}

export function integerOf(value: FieldValue | undefined): number | null {
  if (!value) return null;
  const raw = value.evalValue ?? value.text;
  if (raw === null || raw === '') return null;
  const parsed = Number(raw);
  return Number.isInteger(parsed) ? parsed : null;
}

export function translated(fields: ReadonlyMap<string, FieldValue>, name: string): TranslatedText {
  const out: { en_US?: string; fr?: string } = {};
  const en = fields.get(name)?.text;
  if (en) out.en_US = en;
  const fr = fields.get(`${name}@fr`)?.text;
  if (fr) out.fr = fr;
  return out;
}
