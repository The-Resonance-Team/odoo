/**
 * Helpers for Odoo data XML: a record's fields, their ref/eval attributes and
 * the translated `name@lang` variants.
 */
import { childElements, textOf, type XmlElement } from './xml';

/** The direct `<field>` children of a record, by name. */
export function recordFields(record: XmlElement): Map<string, XmlElement> {
  const fields = new Map<string, XmlElement>();
  for (const field of childElements(record, 'field')) {
    const name = field.attrs['name'];
    if (name) fields.set(name, field);
  }
  return fields;
}

/** The text value of a field, or '' when absent. */
export function fieldText(fields: Map<string, XmlElement>, name: string): string {
  const field = fields.get(name);
  return field ? textOf(field) : '';
}

/** The `ref` attribute of a field, or null when absent. */
export function fieldRef(fields: Map<string, XmlElement>, name: string): string | null {
  return fields.get(name)?.attrs['ref'] ?? null;
}

/** The `eval` attribute of a field, or null when absent. */
export function fieldEval(fields: Map<string, XmlElement>, name: string): string | null {
  return fields.get(name)?.attrs['eval'] ?? null;
}

/** The `name`, `name@nl` and `name@de` fields as a translated text. */
export function translatedFields(
  fields: Map<string, XmlElement>,
  name: string,
): Record<string, string> {
  const text: Record<string, string> = {};
  for (const suffix of ['', '@nl', '@de']) {
    const value = fieldText(fields, name + suffix);
    if (value) text[suffix === '' ? 'en_US' : suffix.slice(1)] = value;
  }
  return text;
}

/** Every xmlid passed to ref(...) inside an eval expression, in order. */
export function refsIn(evalText: string): string[] {
  return [...evalText.matchAll(/ref\('([^']+)'\)/g)].map((match) => match[1] ?? '');
}
