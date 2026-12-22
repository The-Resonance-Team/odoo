/**
 * Minimal XML reader for the Odoo data files: elements, attributes, text and
 * nested <record> elements. Only what the one-off generators need; it is not a
 * general XML parser.
 */

export interface XmlElement {
  readonly kind: 'element';
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: XmlNode[];
}
export interface XmlText {
  readonly kind: 'text';
  readonly text: string;
}
export type XmlNode = XmlElement | XmlText;

export function parseXml(source: string): XmlElement {
  const token =
    /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<\/([A-Za-z0-9_.:-]+)\s*>|<([A-Za-z0-9_.:-]+)((?:\s+[A-Za-z0-9_.:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g;
  const stack: XmlElement[] = [];
  let root: XmlElement | null = null;
  for (const match of source.matchAll(token)) {
    const [, closeTag, openTag, rawAttrs, selfClosing, text] = match;
    if (closeTag) {
      stack.pop();
      continue;
    }
    if (openTag) {
      const attrs: Record<string, string> = {};
      for (const attr of (rawAttrs ?? '').matchAll(/([A-Za-z0-9_.:-]+)="([^"]*)"/g)) {
        attrs[attr[1] as string] = attr[2] as string;
      }
      const element: XmlElement = {
        kind: 'element',
        tag: openTag,
        attrs,
        children: [],
      };
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(element);
      else root = element;
      if (!selfClosing) stack.push(element);
      continue;
    }
    if (text !== undefined) {
      const parent = stack[stack.length - 1];
      if (parent && text.trim() !== '') parent.children.push({ kind: 'text', text });
    }
  }
  if (!root) throw new Error('empty XML document');
  return root;
}

export const elements = (node: XmlElement): XmlElement[] =>
  node.children.filter((child): child is XmlElement => child.kind === 'element');

export type XmlField =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'eval'; readonly value: string }
  | { readonly kind: 'ref'; readonly value: string }
  | { readonly kind: 'records'; readonly records: readonly XmlRecord[] };

export interface XmlRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: ReadonlyMap<string, XmlField>;
}

export function textContent(node: XmlElement): string {
  return node.children
    .map((child) => (child.kind === 'text' ? child.text : textContent(child)))
    .join('')
    .trim();
}

export function parseField(node: XmlElement): XmlField {
  const ref = node.attrs['ref'];
  if (ref !== undefined) return { kind: 'ref', value: ref };
  const evalValue = node.attrs['eval'];
  if (evalValue !== undefined) return { kind: 'eval', value: evalValue };
  const records = elements(node)
    .filter((child) => child.tag === 'record')
    .map(parseRecord);
  if (records.length > 0) return { kind: 'records', records };
  return { kind: 'text', text: textContent(node) };
}

export function parseRecord(node: XmlElement): XmlRecord {
  const fields = new Map<string, XmlField>();
  for (const child of elements(node)) {
    if (child.tag !== 'field') continue;
    const name = child.attrs['name'];
    if (name) fields.set(name, parseField(child));
  }
  return { id: node.attrs['id'] ?? '', model: node.attrs['model'] ?? '', fields };
}
