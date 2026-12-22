/** Field accessors for Odoo XML records (the <record>/<field> data-file shape). */
import { childrenOf, textOf, type XmlNode } from './xml';

/** Fields of a record keyed by name; a name may repeat (several one2many blocks). */
export function fieldsOf(rec: XmlNode): Map<string, XmlNode[]> {
  const fields = new Map<string, XmlNode[]>();
  for (const child of childrenOf(rec, 'field')) {
    const name = child.attrs['name'];
    if (!name) continue;
    const list = fields.get(name);
    if (list) list.push(child);
    else fields.set(name, [child]);
  }
  return fields;
}

export const fieldNode = (fields: Map<string, XmlNode[]>, name: string): XmlNode | null =>
  fields.get(name)?.[0] ?? null;

export function fieldText(fields: Map<string, XmlNode[]>, name: string): string | null {
  const node = fieldNode(fields, name);
  if (!node) return null;
  const text = textOf(node);
  return text === '' ? null : text;
}

export const fieldEval = (fields: Map<string, XmlNode[]>, name: string): string | null =>
  fieldNode(fields, name)?.attrs['eval'] ?? null;

export const fieldRef = (fields: Map<string, XmlNode[]>, name: string): string | null =>
  fieldNode(fields, name)?.attrs['ref'] ?? null;

/** Nested records of an one2many field block. */
export const nestedRecords = (fields: Map<string, XmlNode[]>, name: string): XmlNode[] =>
  (fields.get(name) ?? []).flatMap((field) => childrenOf(field, 'record'));

export const translated = (text: string | null): { en_US?: string } =>
  text ? { en_US: text } : {};

export function boolEval(fields: Map<string, XmlNode[]>, name: string, fallback: boolean): boolean {
  const value = fieldEval(fields, name);
  if (value === null) return fallback;
  return value === 'True' || value === '1';
}

export function numberText(fields: Map<string, XmlNode[]>, name: string): number | null {
  const text = fieldText(fields, name);
  return text === null ? null : Number(text);
}

/** refs of an eval like "[Command.set([ref('a'), ref('b')])]". */
export const refList = (evalText: string | null): readonly string[] =>
  evalText === null ? [] : [...evalText.matchAll(/ref\('([^']+)'\)/g)].map((m) => m[1] as string);
