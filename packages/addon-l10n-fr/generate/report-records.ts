/** Record tree helpers shared by the data-file generators. */
import { childrenNamed, type XmlNode } from './xml';

/** One `<record>` of an Odoo data file with its nesting context. */
export interface RecordNode {
  readonly index: number;
  readonly id: string;
  readonly model: string;
  readonly parent: RecordNode | null;
  readonly parentField: string | null;
  readonly fields: ReadonlyMap<string, readonly XmlNode[]>;
  readonly children: RecordNode[];
}

/** The models that declare a `sequence` field in this data set. */
const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);

/** Collect every record in document order, tracking its parent record and field. */
export function collectRecords(document: XmlNode): RecordNode[] {
  const records: RecordNode[] = [];
  const collect = (node: XmlNode, parent: RecordNode | null, parentField: string | null): void => {
    for (const child of node.children) {
      if (child.name === 'record') {
        const fields = new Map<string, XmlNode[]>();
        for (const field of childrenNamed(child, 'field')) {
          const name = field.attributes['name'] ?? '';
          fields.set(name, [...(fields.get(name) ?? []), field]);
        }
        const record: RecordNode = {
          index: records.length,
          id: child.attributes['id'] ?? '',
          model: child.attributes['model'] ?? '',
          parent,
          parentField,
          fields,
          children: [],
        };
        records.push(record);
        parent?.children.push(record);
        for (const field of childrenNamed(child, 'field')) {
          collect(field, record, field.attributes['name'] ?? null);
        }
      } else {
        collect(child, parent, parentField);
      }
    }
  };
  collect(document, null, null);
  return records;
}

/** Odoo's auto_sequence counter: a shared multiple of 10 for sequenced models. */
export function sequenceByRecord(records: readonly RecordNode[]): Map<number, number> {
  const sequences = new Map<number, number>();
  let autoSequence = 0;
  for (const record of records) {
    if (!SEQUENCED_MODELS.has(record.model)) continue;
    autoSequence += 10;
    sequences.set(record.index, autoSequence);
  }
  return sequences;
}

export function textOf(record: RecordNode, name: string): string | null {
  const fields = record.fields.get(name);
  if (!fields || fields.length === 0) return null;
  return (fields[0] as XmlNode).text;
}

export function refOf(record: RecordNode, name: string): string | null {
  return record.fields.get(name)?.[0]?.attributes['ref'] ?? null;
}

export function evalOf(record: RecordNode, name: string): string | null {
  return record.fields.get(name)?.[0]?.attributes['eval'] ?? null;
}

export function translated(record: RecordNode, field: string): { en_US?: string; fr_FR?: string } {
  const value: { en_US?: string; fr_FR?: string } = {};
  const en = textOf(record, field);
  const fr = textOf(record, `${field}@fr`);
  if (en) value.en_US = en;
  if (fr) value.fr_FR = fr;
  return value;
}
