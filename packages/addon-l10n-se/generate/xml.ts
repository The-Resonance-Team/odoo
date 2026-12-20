/**
 * Minimal reader for the Odoo data-XML subset used by l10n_se: nested
 * <record id="..." model="..."> elements with <field> children. Only what the
 * one-off report generator needs; it is not a general XML parser.
 */
export interface XmlField {
  readonly kind: 'text' | 'ref' | 'eval';
  readonly value: string;
}

export interface XmlRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: Record<string, XmlField>;
  readonly children: XmlRecord[];
}

const decodeEntities = (value: string): string =>
  value
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');

const RECORD_OPEN = /<record id="([^"]+)" model="([^"]+)">/;
const FIELD_REF = /<field name="([^"]+)" ref="([^"]+)"\s*\/>/;
const FIELD_EVAL = /<field name="([^"]+)" eval="([^"]+)"\s*\/>/;
const FIELD_EMPTY = /<field name="([^"]+)"\s*\/>/;
const FIELD_INLINE = /<field name="([^"]+)"[^>]*>([^<]*)<\/field>/;
const FIELD_OPEN = /<field name="([^"]+)"[^>]*>/;

export function parseOdooXml(text: string): XmlRecord[] {
  const roots: XmlRecord[] = [];
  const stack: XmlRecord[] = [];
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    const open = RECORD_OPEN.exec(line);
    if (open) {
      const record: XmlRecord = {
        id: open[1] as string,
        model: open[2] as string,
        fields: {},
        children: [],
      };
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(record);
      else roots.push(record);
      stack.push(record);
      continue;
    }
    if (line === '</record>') {
      stack.pop();
      continue;
    }
    const current = stack[stack.length - 1];
    if (!current) continue;
    const ref = FIELD_REF.exec(line);
    if (ref) {
      current.fields[ref[1] as string] = { kind: 'ref', value: ref[2] as string };
      continue;
    }
    const evalField = FIELD_EVAL.exec(line);
    if (evalField) {
      current.fields[evalField[1] as string] = { kind: 'eval', value: evalField[2] as string };
      continue;
    }
    const inline = FIELD_INLINE.exec(line);
    if (inline) {
      current.fields[inline[1] as string] = {
        kind: 'text',
        value: decodeEntities(inline[2] as string),
      };
      continue;
    }
    const empty = FIELD_EMPTY.exec(line);
    if (empty) {
      current.fields[empty[1] as string] = { kind: 'text', value: '' };
      continue;
    }
    const openField = FIELD_OPEN.exec(line);
    if (openField) {
      current.fields[openField[1] as string] = { kind: 'text', value: '' };
    }
  }
  return roots;
}

/** Every record of the tree in document order (depth-first). */
export function flattenRecords(records: readonly XmlRecord[]): XmlRecord[] {
  const out: XmlRecord[] = [];
  const visit = (record: XmlRecord): void => {
    out.push(record);
    for (const child of record.children) visit(child);
  };
  for (const record of records) visit(record);
  return out;
}
