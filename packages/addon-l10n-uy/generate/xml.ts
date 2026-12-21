/**
 * Tiny XML reader for the pinned Odoo data files: elements, attributes, text
 * and the five named entities. It is not a general XML parser (no namespaces,
 * DTDs or CDATA) because the report data uses none of those.
 */
export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly (XmlNode | string)[];
}

interface MutableNode {
  tag: string;
  attrs: Record<string, string>;
  children: (MutableNode | string)[];
}

const ATTR_RE = /([\w.:-]+)\s*=\s*"([^"]*)"/g;

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&([a-z]+);/g, (whole, name: string) => ENTITIES[name] ?? whole);
}

function parseAttrs(text: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of text.matchAll(ATTR_RE)) {
    attrs[match[1] as string] = decodeEntities(match[2] as string);
  }
  return attrs;
}

/** Parse one XML document into its root element. */
export function parseXml(source: string): XmlNode {
  const root: MutableNode = { tag: '#root', attrs: {}, children: [] };
  const stack: MutableNode[] = [root];
  let i = 0;
  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt === -1) {
      pushText(stack[stack.length - 1] as MutableNode, source.slice(i));
      break;
    }
    if (lt > i) pushText(stack[stack.length - 1] as MutableNode, source.slice(i, lt));
    if (source.startsWith('<!--', lt)) {
      i = source.indexOf('-->', lt) + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      i = source.indexOf('?>', lt) + 2;
      continue;
    }
    const gt = source.indexOf('>', lt);
    const raw = source.slice(lt + 1, gt).trim();
    if (raw.startsWith('/')) {
      stack.pop();
    } else {
      const selfClosing = raw.endsWith('/');
      const body = selfClosing ? raw.slice(0, -1).trim() : raw;
      const space = body.search(/\s/);
      const tag = space === -1 ? body : body.slice(0, space);
      const node: MutableNode = {
        tag,
        attrs: parseAttrs(space === -1 ? '' : body.slice(space + 1)),
        children: [],
      };
      (stack[stack.length - 1] as MutableNode).children.push(node);
      if (!selfClosing) stack.push(node);
    }
    i = gt + 1;
  }
  const document = root.children.find((child): child is MutableNode => typeof child !== 'string');
  if (!document) throw new Error('empty XML document');
  return document;
}

function pushText(parent: MutableNode, raw: string): void {
  const text = decodeEntities(raw);
  if (text.trim() !== '') parent.children.push(text);
}

/** Child elements, optionally filtered by tag name. */
export function childElements(node: XmlNode, tag?: string): XmlNode[] {
  return node.children.filter(
    (child): child is XmlNode =>
      typeof child !== 'string' && (tag === undefined || child.tag === tag),
  );
}

/** Concatenated text content of an element. */
export function nodeText(node: XmlNode): string {
  return node.children
    .map((child) => (typeof child === 'string' ? child : nodeText(child)))
    .join('')
    .trim();
}

/** One attribute value, or undefined. */
export function attrOf(node: XmlNode, name: string): string | undefined {
  return node.attrs[name];
}

/** Depth-first walk over every element. */
export function* walk(node: XmlNode): Generator<XmlNode> {
  yield node;
  for (const child of childElements(node)) yield* walk(child);
}
