/**
 * Minimal XML reader for Odoo data files (elements, attributes and text; no
 * namespaces, DTDs or mixed-content ordering beyond text accumulation).
 */
export interface XmlNode {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: XmlNode[];
  text: string;
}

const decode = (value: string): string =>
  value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&');

function tagEnd(source: string, start: number): number {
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

const ATTR = /([A-Za-z_:][-A-Za-z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)')/g;

function parseTag(body: string): { name: string; attrs: Record<string, string> } {
  const name = (/^[A-Za-z_:][-A-Za-z0-9_:.]*/.exec(body) ?? [''])[0];
  const attrs: Record<string, string> = {};
  for (const match of body.matchAll(ATTR)) {
    attrs[match[1] as string] = decode(match[3] ?? match[4] ?? '');
  }
  return { name, attrs };
}

export function parseXml(source: string): XmlNode {
  const document: XmlNode = { name: '#document', attrs: {}, children: [], text: '' };
  const stack: XmlNode[] = [document];
  let i = 0;
  while (i < source.length) {
    const lt = source.indexOf('<', i);
    const top = stack[stack.length - 1] as XmlNode;
    if (lt === -1) {
      top.text += decode(source.slice(i));
      break;
    }
    if (lt > i) top.text += decode(source.slice(i, lt));
    if (source.startsWith('<?', lt)) {
      i = source.indexOf('?>', lt) + 2;
      continue;
    }
    if (source.startsWith('<!--', lt)) {
      i = source.indexOf('-->', lt) + 3;
      continue;
    }
    if (source.startsWith('<![CDATA[', lt)) {
      const end = source.indexOf(']]>', lt);
      top.text += source.slice(lt + 9, end);
      i = end + 3;
      continue;
    }
    const gt = tagEnd(source, lt);
    const raw = source.slice(lt + 1, gt).trim();
    if (raw.startsWith('/')) {
      stack.pop();
    } else {
      const selfClosing = raw.endsWith('/');
      const { name, attrs } = parseTag(selfClosing ? raw.slice(0, -1) : raw);
      const node: XmlNode = { name, attrs, children: [], text: '' };
      top.children.push(node);
      if (!selfClosing) stack.push(node);
    }
    i = gt + 1;
  }
  return document;
}

export interface XmlField {
  readonly name: string;
  readonly text: string;
  /** Field attributes other than name/type (ref, eval, ...). */
  readonly attrs: Readonly<Record<string, string>>;
  readonly records: readonly XmlRecord[];
}

export interface XmlRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: readonly XmlField[];
}

function recordsIn(node: XmlNode): XmlRecord[] {
  return node.children.filter((child) => child.name === 'record').map(toRecord);
}

function toRecord(node: XmlNode): XmlRecord {
  return {
    id: node.attrs['id'] ?? '',
    model: node.attrs['model'] ?? '',
    fields: node.children
      .filter((child) => child.name === 'field')
      .map((field) => ({
        name: field.attrs['name'] ?? '',
        text: field.text.trim(),
        attrs: Object.fromEntries(
          Object.entries(field.attrs).filter(([key]) => key !== 'name' && key !== 'type'),
        ),
        records: recordsIn(field),
      })),
  };
}

/** Top-level records of an Odoo data file, unwrapping the <odoo> root. */
export function recordsOf(document: XmlNode): XmlRecord[] {
  return document.children.flatMap((child) =>
    child.name === 'record' ? [toRecord(child)] : recordsOf(child),
  );
}

export function fieldOf(record: XmlRecord, name: string): XmlField | undefined {
  return record.fields.find((field) => field.name === name);
}

export function textOf(record: XmlRecord, name: string): string {
  return fieldOf(record, name)?.text ?? '';
}

/** A field written as ref="xmlid" (Odoo's relational reference shorthand). */
export function refOf(record: XmlRecord, name: string): string {
  return fieldOf(record, name)?.attrs['ref'] ?? '';
}

/** A field written as eval="..." (Odoo's Python-literal shorthand). */
export function evalOf(record: XmlRecord, name: string): string {
  return fieldOf(record, name)?.attrs['eval'] ?? '';
}

export function nestedOf(record: XmlRecord, name: string): XmlRecord[] {
  return [...(fieldOf(record, name)?.records ?? [])];
}
