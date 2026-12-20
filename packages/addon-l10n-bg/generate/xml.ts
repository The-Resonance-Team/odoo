/**
 * Small XML reader for Odoo data files, enough for l10n_bg's tax_report.xml.
 *
 * Only elements and text are needed: Odoo data files are <record> elements
 * whose <field> children hold text, eval values, or nested <record>s. This is
 * a generator-time helper; the generated JSON is what the package ships.
 */
export interface XmlElement {
  readonly kind: 'element';
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
}

export interface XmlText {
  readonly kind: 'text';
  readonly text: string;
}

export type XmlNode = XmlElement | XmlText;

const TAG = /<(\/?)([A-Za-z_][\w.:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
const ATTR = /([\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

function decode(text: string): string {
  return text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of source.matchAll(ATTR)) {
    attrs[match[1] as string] = decode(match[2] ?? match[3] ?? '');
  }
  return attrs;
}

/** Parse a document and return the children of its root element. */
export function parseXml(source: string): readonly XmlNode[] {
  const root: XmlElement = { kind: 'element', tag: '#root', attrs: {}, children: [] };
  const stack: { element: XmlElement; children: XmlNode[] }[] = [{ element: root, children: [] }];
  let cursor = 0;
  for (const match of source.matchAll(TAG)) {
    const start = match.index;
    if (start > cursor) {
      const text = source.slice(cursor, start);
      if (text.trim() !== '') {
        stack[stack.length - 1]!.children.push({ kind: 'text', text: decode(text) });
      }
    }
    cursor = start + match[0].length;
    const closing = match[1] === '/';
    const tag = match[2] as string;
    const selfClosing = match[4] === '/';
    if (closing) {
      const top = stack.pop();
      if (!top || top.element.tag !== tag) {
        throw new Error(`unbalanced XML: </${tag}>`);
      }
      const element: XmlElement = {
        kind: 'element',
        tag,
        attrs: top.element.attrs,
        children: top.children,
      };
      stack[stack.length - 1]!.children.push(element);
      continue;
    }
    const element: XmlElement = {
      kind: 'element',
      tag,
      attrs: parseAttrs(match[3] ?? ''),
      children: [],
    };
    if (selfClosing) {
      stack[stack.length - 1]!.children.push(element);
    } else {
      stack.push({ element, children: [] });
    }
  }
  if (stack.length !== 1) throw new Error('unbalanced XML: unclosed elements');
  return stack[0]!.children;
}

export type XmlFieldValue = string | boolean | readonly OdooRecord[];

export interface OdooRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: ReadonlyMap<string, XmlFieldValue>;
}

function evalValue(raw: string): string | boolean {
  if (raw === 'True') return true;
  if (raw === 'False') return false;
  return raw;
}

function textOf(nodes: readonly XmlNode[]): string {
  return nodes
    .filter((node): node is XmlText => node.kind === 'text')
    .map((node) => node.text)
    .join('')
    .trim();
}

function recordsOf(nodes: readonly XmlNode[]): OdooRecord[] {
  const records: OdooRecord[] = [];
  for (const node of nodes) {
    if (node.kind !== 'element') continue;
    if (node.tag === 'record') records.push(recordOf(node));
    else records.push(...recordsOf(node.children));
  }
  return records;
}

function recordOf(element: XmlElement): OdooRecord {
  const fields = new Map<string, XmlFieldValue>();
  for (const child of element.children) {
    if (child.kind !== 'element' || child.tag !== 'field') continue;
    const name = child.attrs.name;
    if (name === undefined) throw new Error('a <field> has no name');
    if (child.attrs.eval !== undefined) {
      fields.set(name, evalValue(child.attrs.eval));
    } else if (child.attrs.ref !== undefined) {
      // xmlid reference, kept as its dotted name instead of a database id.
      fields.set(name, child.attrs.ref);
    } else if (child.children.some((node) => node.kind === 'element' && node.tag === 'record')) {
      fields.set(name, recordsOf(child.children));
    } else {
      fields.set(name, textOf(child.children));
    }
  }
  return { id: element.attrs.id ?? '', model: element.attrs.model ?? '', fields };
}

/** Every <record> of the document, depth first in document order. */
export function odooRecords(source: string): readonly OdooRecord[] {
  return recordsOf(parseXml(source));
}

/** One string field, or '' when the record does not set it. */
export function stringField(record: OdooRecord, name: string): string {
  const value = record.fields.get(name);
  return typeof value === 'string' ? value : '';
}

/** One nested-record field, or [] when absent. */
export function recordField(record: OdooRecord, name: string): readonly OdooRecord[] {
  const value = record.fields.get(name);
  return Array.isArray(value) ? (value as readonly OdooRecord[]) : [];
}
