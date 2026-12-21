/**
 * Minimal XML reader for the Jordan tax report data file.
 *
 * Only what that file uses is supported: elements with quoted attributes,
 * text, XML comments and the declaration. There is no namespace, CDATA or
 * DTD, and only the five predefined entities are decoded. Records are read
 * as a flat pre-order list, which is the order Odoo's XML loader creates
 * them in.
 */

export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  readonly text: string;
}

export interface XmlField {
  readonly name: string;
  /** Text content when the field has no record children. */
  readonly text: string | null;
  readonly evalValue: string | null;
  readonly ref: string | null;
  readonly records: readonly XmlRecord[];
}

export interface XmlRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: readonly XmlField[];
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decode(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ENTITIES[name] ?? '');
}

function findTagEnd(source: string, start: number): number {
  let quote: string | null = null;
  for (let i = start + 1; i < source.length; i += 1) {
    const c = source[i] as string;
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === '>') {
      return i;
    }
  }
  throw new Error('unterminated XML tag');
}

function parseAttrs(body: string): { tag: string; attrs: Record<string, string> } {
  const match = /^([^\s/]+)/.exec(body);
  if (!match) throw new Error(`malformed XML tag: ${body}`);
  const tag = match[1] as string;
  const attrs: Record<string, string> = {};
  const attrRe = /([^\s=/]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let attr: RegExpExecArray | null;
  while ((attr = attrRe.exec(body)) !== null) {
    attrs[attr[1] as string] = decode((attr[3] ?? attr[4]) as string);
  }
  return { tag, attrs };
}

/** Parse the document and return its root element (the first top-level one). */
export function parseXml(source: string): XmlElement {
  const doc: { tag: string; attrs: Record<string, string>; children: XmlElement[]; text: string } =
    {
      tag: '#document',
      attrs: {},
      children: [],
      text: '',
    };
  const stack = [doc];
  let i = 0;
  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt === -1) {
      stack[stack.length - 1]!.text += decode(source.slice(i));
      break;
    }
    stack[stack.length - 1]!.text += decode(source.slice(i, lt));
    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt);
      if (end === -1) throw new Error('unterminated XML comment');
      i = end + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      const end = source.indexOf('?>', lt);
      if (end === -1) throw new Error('unterminated XML declaration');
      i = end + 2;
      continue;
    }
    const gt = findTagEnd(source, lt);
    const raw = source.slice(lt + 1, gt).trim();
    if (raw.startsWith('/')) {
      stack.pop();
    } else {
      const selfClosing = raw.endsWith('/');
      const { tag, attrs } = parseAttrs(selfClosing ? raw.slice(0, -1) : raw);
      const element = { tag, attrs, children: [] as XmlElement[], text: '' };
      stack[stack.length - 1]!.children.push(element);
      if (!selfClosing) stack.push(element);
    }
    i = gt + 1;
  }
  const root = doc.children[0];
  if (!root) throw new Error('empty XML document');
  return root;
}

function toField(element: XmlElement): XmlField {
  const recordChildren = element.children.filter((child) => child.tag === 'record');
  return {
    name: element.attrs.name ?? '',
    text: recordChildren.length === 0 ? element.text : null,
    evalValue: element.attrs.eval ?? null,
    ref: element.attrs.ref ?? null,
    records: recordChildren.map(toRecord),
  };
}

function toRecord(element: XmlElement): XmlRecord {
  return {
    id: element.attrs.id ?? '',
    model: element.attrs.model ?? '',
    fields: element.children.filter((child) => child.tag === 'field').map(toField),
  };
}

/** Every `<record>` of the document in Odoo's creation order (pre-order). */
export function recordsOf(root: XmlElement): readonly XmlRecord[] {
  const out: XmlRecord[] = [];
  const visit = (record: XmlRecord): void => {
    out.push(record);
    for (const field of record.fields) for (const child of field.records) visit(child);
  };
  for (const child of root.children) {
    if (child.tag === 'record') visit(toRecord(child));
  }
  return out;
}

/** Field lookup by name; records keep document order. */
export function fieldOf(record: XmlRecord, name: string): XmlField | undefined {
  return record.fields.find((field) => field.name === name);
}

/** Trimmed text value of a plain field, or null when absent/empty. */
export function textOf(record: XmlRecord, name: string): string | null {
  const field = fieldOf(record, name);
  if (!field || field.text === null) return null;
  const text = field.text.trim();
  return text === '' ? null : text;
}

/** eval attribute value of a field, or null. */
export function evalOf(record: XmlRecord, name: string): string | null {
  return fieldOf(record, name)?.evalValue ?? null;
}

/** ref attribute value of a field, or null. */
export function refOf(record: XmlRecord, name: string): string | null {
  return fieldOf(record, name)?.ref ?? null;
}

/** Nested record children of a one2many field. */
export function recordsIn(record: XmlRecord, name: string): readonly XmlRecord[] {
  return fieldOf(record, name)?.records ?? [];
}
