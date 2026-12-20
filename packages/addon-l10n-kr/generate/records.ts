/** Record/field accessors over the parsed Odoo XML. */
import type { XmlNode } from './xml';

export const fieldOf = (record: XmlNode, name: string): XmlNode | undefined =>
  record.children.find((child) => child.tag === 'field' && child.attrs.name === name);

export const childRecords = (record: XmlNode, name: string): XmlNode[] => {
  const field = fieldOf(record, name);
  return field ? field.children.filter((child) => child.tag === 'record') : [];
};

export const textOf = (record: XmlNode, name: string): string | null =>
  fieldOf(record, name)?.text ?? null;

export const evalOf = (record: XmlNode, name: string): string | null =>
  fieldOf(record, name)?.attrs.eval ?? null;

export const refOf = (record: XmlNode, name: string): string | null =>
  fieldOf(record, name)?.attrs.ref ?? null;

export function translatedOf(record: XmlNode, name: string): { en_US?: string; ko_KR?: string } {
  const en = textOf(record, name) ?? '';
  const ko = textOf(record, `${name}@ko_KR`) ?? '';
  const out: { en_US?: string; ko_KR?: string } = {};
  if (en) out.en_US = en;
  if (ko) out.ko_KR = ko;
  return out;
}

/** Interpret an XML eval attribute holding a boolean-ish literal. */
export function boolOfEval(evalText: string | null): boolean | null {
  if (evalText === null) return null;
  if (['1', 'True', 'true'].includes(evalText)) return true;
  if (['0', 'False', 'false'].includes(evalText)) return false;
  return null;
}
