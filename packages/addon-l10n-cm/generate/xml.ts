/**
 * Minimal XML reader for Odoo's data files.
 *
 * It understands elements, attributes, text and the predefined entities; it is
 * a generator helper only, and the package runtime reads the generated JSON.
 */

/** One XML element with its attributes, children and concatenated text. */
export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
  readonly text: string;
}

interface MutableNode {
  tag: string;
  attrs: Record<string, string>;
  children: MutableNode[];
  text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

/** Decode the predefined and numeric XML entities. */
export function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return ENTITIES[entity] ?? whole;
  });
}

/** Parse an XML document and return its root element. */
export function parseXml(source: string): XmlNode {
  const document: MutableNode = { tag: '#document', attrs: {}, children: [], text: '' };
  const stack: MutableNode[] = [document];
  const token = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<([^>]+)>|([^<]+)/g;
  for (const match of source.matchAll(token)) {
    const [, inside, text] = match;
    if (inside === undefined && text === undefined) continue;
    const parent = stack[stack.length - 1];
    if (text !== undefined) {
      parent.text += decodeEntities(text);
      continue;
    }
    const inner = inside.trim();
    if (inner.startsWith('/')) {
      stack.pop();
      continue;
    }
    const selfClosing = inner.endsWith('/');
    const body = selfClosing ? inner.slice(0, -1) : inner;
    const tag = body.match(/^[^\s]+/)?.[0] ?? '';
    const attrs: Record<string, string> = {};
    for (const attr of body.matchAll(/([\w:.-]+)="([^"]*)"/g)) {
      attrs[attr[1]] = decodeEntities(attr[2]);
    }
    const node: MutableNode = { tag, attrs, children: [], text: '' };
    parent.children.push(node);
    if (!selfClosing) stack.push(node);
  }
  const root = document.children[0];
  if (!root) throw new Error('parseXml: the document has no root element');
  return root;
}
