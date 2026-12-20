// Flattens the nested <record> elements of an Odoo data file into records with
// their parent relation, keeping the XML loader's field values verbatim.
import { parseXml, type XmlElement } from './xml';

export interface RawField {
  name: string;
  text: string;
  ref: string | null;
  eval: string | null;
}

export interface RawRecord {
  xmlid: string;
  model: string;
  parentXmlid: string | null;
  parentField: string | null;
  fields: RawField[];
}

export interface Text {
  en_US?: string;
  ja_JP?: string;
}

function textOf(el: XmlElement): string {
  return el.children.filter((c): c is string => typeof c === 'string').join('');
}

function collect(
  el: XmlElement,
  parent: RawRecord | null,
  parentField: string | null,
  out: RawRecord[],
): void {
  for (const child of el.children) {
    if (typeof child === 'string') continue;
    if (child.tag !== 'record') {
      collect(child, parent, parentField, out);
      continue;
    }
    const rec: RawRecord = {
      xmlid: child.attrs['id'] ?? '',
      model: child.attrs['model'] ?? '',
      parentXmlid: parent?.xmlid ?? null,
      parentField,
      fields: [],
    };
    out.push(rec);
    for (const fieldEl of child.children) {
      if (typeof fieldEl === 'string' || fieldEl.tag !== 'field') continue;
      const parsed: RawField = {
        name: fieldEl.attrs['name'] ?? '',
        text: textOf(fieldEl),
        ref: fieldEl.attrs['ref'] ?? null,
        eval: fieldEl.attrs['eval'] ?? null,
      };
      rec.fields.push(parsed);
      collect(fieldEl, rec, parsed.name, out);
    }
  }
}

/** Parse one XML document and flatten its records in document order. */
export function collectRecords(source: string): RawRecord[] {
  const out: RawRecord[] = [];
  collect(parseXml(source), null, null, out);
  return out;
}

export function field(rec: RawRecord, name: string): RawField | undefined {
  return rec.fields.find((f) => f.name === name);
}

export function textValue(rec: RawRecord, name: string): string | null {
  const value = field(rec, name)?.text;
  return value === undefined || value === '' ? null : value;
}

export function boolValue(rec: RawRecord, name: string): boolean | null {
  const value = field(rec, name)?.eval;
  if (value === 'True') return true;
  if (value === 'False') return false;
  return null;
}

/** The refs of an eval many2many command such as `[(6, 0, [ref('a.b')])]`. */
export function refList(rec: RawRecord, name: string): string[] {
  const value = field(rec, name)?.eval ?? '';
  return (value.match(/ref\('([^']+)'\)/g) ?? []).map((m) => m.slice(5, -2));
}

export function translated(rec: RawRecord, name: string): Text {
  const out: Text = {};
  const base = textValue(rec, name);
  const ja = textValue(rec, `${name}@ja_JP`);
  if (base !== null) out.en_US = base;
  if (ja !== null) out.ja_JP = ja;
  return out;
}
