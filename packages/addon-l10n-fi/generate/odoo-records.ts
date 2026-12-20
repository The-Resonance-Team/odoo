import type { XmlNode } from './xml';

/** One <field> of an Odoo XML record. */
export interface RawField {
  text?: string;
  ref?: string;
  eval?: string;
  records?: RawRecord[];
}

/** One <record> of an Odoo XML data file, with nested records kept per field. */
export interface RawRecord {
  id: string;
  model: string;
  sequence?: number;
  fields: Map<string, RawField>;
}

/**
 * Walks an Odoo XML document depth-first and returns every record in document
 * order, parents before their nested records.
 *
 * Sequences reproduce the XML loader's auto_sequence counter
 * (odoo/tools/convert.py:472-475, :628, :661-666): one counter per <odoo>
 * element, +10 for every record whose model is in sequenceModels and whose XML
 * sets no explicit sequence. Explicit XML sequences are not read here because
 * the Finnish files set none.
 */
export function readOdooRecords(
  document: XmlNode,
  sequenceModels: ReadonlySet<string>,
): RawRecord[] {
  const all: RawRecord[] = [];
  let nextSequence = 0;

  const build = (node: XmlNode): RawRecord => {
    const record: RawRecord = {
      id: node.attrs.id ?? '',
      model: node.attrs.model ?? '',
      fields: new Map(),
    };
    all.push(record);
    if (sequenceModels.has(record.model)) {
      nextSequence += 10;
      record.sequence = nextSequence;
    }
    for (const child of node.children) {
      if (child.tag !== 'field') continue;
      const name = child.attrs.name;
      if (!name) continue;
      const field: RawField = {};
      if (child.attrs.ref) field.ref = child.attrs.ref;
      if (child.attrs.eval) field.eval = child.attrs.eval;
      const text = child.text.trim();
      if (text) field.text = text;
      const nested = child.children.filter((c) => c.tag === 'record');
      if (nested.length > 0) field.records = nested.map(build);
      record.fields.set(name, field);
    }
    return record;
  };

  const visit = (node: XmlNode): void => {
    for (const child of node.children) {
      if (child.tag === 'record') build(child);
      else visit(child);
    }
  };
  visit(document);
  return all;
}
