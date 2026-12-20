/**
 * Odoo data-file reader: turns a `<odoo>` document into records with nested
 * one2many children, mirroring odoo/tools/convert.py xml_import.
 *
 * Sequence: `_tag_record` gives a record of a model with a `sequence` field
 * the next auto_sequence value (10, 20, ...) when the XML sets none
 * (convert.py:375-378, :662-666). The counter is shared by every record of
 * the file (one per `<odoo auto_sequence="1">` root), and a record consumes
 * its number before its nested children are created.
 */
import { parseXml, type XmlElement } from './xml';

export type OdooFieldValue = string | boolean | number | readonly string[] | readonly OdooRecord[];

export interface OdooRecord {
  readonly xmlid: string;
  readonly model: string;
  readonly fields: ReadonlyMap<string, OdooFieldValue>;
  readonly parent: OdooRecord | null;
  readonly parentField: string | null;
}

const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);

export function parseOdooData(source: string): readonly OdooRecord[] {
  const root = parseXml(source);
  if (root.tag !== 'odoo' && root.tag !== 'data' && root.tag !== 'openerp') {
    throw new Error(`unexpected XML root <${root.tag}>`);
  }
  let counter = 0;
  const next = (): number => {
    counter += 10;
    return counter;
  };
  const records: OdooRecord[] = [];
  for (const child of root.children) {
    if (child.tag === 'record') records.push(parseRecord(child, null, null, next));
  }
  return records;
}

function parseRecord(
  element: XmlElement,
  parent: OdooRecord | null,
  parentField: string | null,
  next: () => number,
): OdooRecord {
  const xmlid = element.attrs['id'];
  const model = element.attrs['model'];
  if (!xmlid || !model) throw new Error('record without id or model');
  const fieldElements = element.children.filter((c) => c.tag === 'field');
  const declaresSequence = fieldElements.some((f) => f.attrs['name'] === 'sequence');
  const autoSequence = SEQUENCED_MODELS.has(model) && !declaresSequence ? next() : null;
  const fields = new Map<string, OdooFieldValue>();
  const record: OdooRecord = { xmlid, model, fields, parent, parentField };
  for (const field of fieldElements) {
    const name = field.attrs['name'];
    if (!name) throw new Error(`field without name in ${xmlid}`);
    fields.set(name, parseField(field, record, next));
  }
  if (autoSequence !== null) fields.set('sequence', autoSequence);
  return record;
}

function parseField(element: XmlElement, record: OdooRecord, next: () => number): OdooFieldValue {
  const nested = element.children.filter((c) => c.tag === 'record');
  if (nested.length > 0) {
    const name = element.attrs['name'] as string;
    return nested.map((child) => parseRecord(child, record, name, next));
  }
  const ref = element.attrs['ref'];
  if (ref !== undefined) return ref;
  const evalText = element.attrs['eval'];
  if (evalText !== undefined) return parseEval(evalText);
  return element.text;
}

/** Only the eval forms used by the pinned files: booleans and Command.set refs. */
function parseEval(text: string): boolean | readonly string[] {
  const value = text.trim();
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  if (value.startsWith('[Command.set(')) {
    const refs: string[] = [];
    for (const m of value.matchAll(/ref\('([^']+)'\)/g)) refs.push(m[1] as string);
    return refs;
  }
  throw new Error(`unsupported eval: ${value}`);
}
