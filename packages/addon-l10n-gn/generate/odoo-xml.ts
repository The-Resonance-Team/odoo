/**
 * Minimal parser for the Odoo XML data subset used by l10n_gn: <record> and
 * <field> elements, nested records inside o2m fields, text values, ref="..." and
 * eval="..." attributes. Other elements are rejected so drift fails loudly.
 */

export interface OdooXmlRef {
  readonly ref: string;
}

export interface OdooXmlEval {
  readonly eval: string;
}

export type OdooXmlValue = string | OdooXmlRef | OdooXmlEval | readonly OdooXmlRecord[];

export interface OdooXmlRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: ReadonlyMap<string, OdooXmlValue>;
}

interface MutableRecord {
  id: string;
  model: string;
  fields: Map<string, OdooXmlValue>;
}

interface OpenField {
  name: string;
  record: MutableRecord;
  text: string;
}

const attrsOf = (raw: string): Readonly<Record<string, string>> => {
  const attrs: Record<string, string> = {};
  for (const match of raw.matchAll(/([\w@.:-]+)="([^"]*)"/g)) {
    attrs[match[1] as string] = match[2] as string;
  }
  return attrs;
};

export function parseOdooXmlRecords(text: string): readonly OdooXmlRecord[] {
  const roots: MutableRecord[] = [];
  const records: MutableRecord[] = [];
  const fields: OpenField[] = [];
  const tag = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[^<>]*?)?)(\/?)>/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = tag.exec(text)) !== null) {
    const between = text.slice(last, match.index);
    last = tag.lastIndex;
    if (between.trim() !== '' && fields.length > 0) {
      fields[fields.length - 1]!.text += between;
    }
    const closing = match[1] === '/';
    const name = match[2] as string;
    const selfClosing = match[4] === '/';
    const attrs = attrsOf(match[3] ?? '');
    if (name === 'record') {
      if (closing) {
        records.pop();
        continue;
      }
      const record: MutableRecord = {
        id: attrs['id'] ?? '',
        model: attrs['model'] ?? '',
        fields: new Map(),
      };
      const parentField = fields[fields.length - 1];
      if (parentField) {
        const value = parentField.record.fields.get(parentField.name);
        if (!Array.isArray(value)) {
          throw new Error(`record ${record.id} nested in non-list field ${parentField.name}`);
        }
        (value as MutableRecord[]).push(record);
      } else {
        roots.push(record);
      }
      if (!selfClosing) records.push(record);
      continue;
    }
    if (name === 'field') {
      if (closing) {
        const field = fields.pop();
        if (!field) throw new Error('unbalanced </field>');
        const current = field.record.fields.get(field.name);
        if (Array.isArray(current) && current.length > 0) continue;
        if (field.text.trim() !== '') {
          field.record.fields.set(field.name, field.text.trim());
        } else if (Array.isArray(current)) {
          field.record.fields.set(field.name, '');
        }
        continue;
      }
      const record = records[records.length - 1];
      if (!record) throw new Error('field outside a record');
      const fieldName = attrs['name'] ?? '';
      const ref = attrs['ref'];
      const evalValue = attrs['eval'];
      if (ref !== undefined || evalValue !== undefined) {
        if (!selfClosing) throw new Error(`field ${fieldName} has ref/eval and children`);
        record.fields.set(fieldName, ref !== undefined ? { ref } : { eval: evalValue as string });
        continue;
      }
      record.fields.set(fieldName, []);
      if (!selfClosing) fields.push({ name: fieldName, record, text: '' });
      continue;
    }
    if (name === 'odoo') continue;
    throw new Error(`unsupported XML element <${name}>`);
  }
  if (fields.length > 0 || records.length > 0) throw new Error('unbalanced Odoo XML');
  return roots;
}
