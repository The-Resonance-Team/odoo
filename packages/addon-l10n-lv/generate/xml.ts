/**
 * Minimal XML reader for the Odoo data files: elements, attributes, nested
 * children and text. Comments, the XML declaration and CDATA are handled;
 * entities are decoded. It is a generation-time tool, not a runtime surface.
 */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  /** Concatenated direct text content, entities decoded. */
  readonly text: string;
}

interface MutableElement {
  tag: string;
  attrs: Record<string, string>;
  children: MutableElement[];
  text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(raw: string): string {
  return raw.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x')) return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    if (body.startsWith('#')) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? whole;
  });
}

function findTagEnd(source: string, start: number): number {
  let quote: string | null = null;
  for (let i = start + 1; i < source.length; i += 1) {
    const c = source[i] as string;
    if (quote) {
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if (c === '>') return i;
  }
  throw new Error('unterminated XML tag');
}

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_:][\w:.-]*)\s*=\s*"([^"]*)"/g;
  for (const match of raw.matchAll(re)) {
    attrs[match[1] as string] = decodeEntities(match[2] as string);
  }
  return attrs;
}

export function parseXml(source: string): XmlElement {
  const root: MutableElement = { tag: '#document', attrs: {}, children: [], text: '' };
  const stack: MutableElement[] = [root];
  let i = 0;
  const pushText = (raw: string): void => {
    stack[stack.length - 1]!.text += decodeEntities(raw);
  };
  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt === -1) {
      pushText(source.slice(i));
      break;
    }
    if (lt > i) pushText(source.slice(i, lt));
    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt + 4);
      i = end === -1 ? source.length : end + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      const end = source.indexOf('?>', lt + 2);
      i = end === -1 ? source.length : end + 2;
      continue;
    }
    if (source.startsWith('<![CDATA[', lt)) {
      const end = source.indexOf(']]>', lt + 9);
      pushText(source.slice(lt + 9, end === -1 ? source.length : end));
      i = end === -1 ? source.length : end + 3;
      continue;
    }
    if (source.startsWith('<!', lt)) {
      const end = source.indexOf('>', lt + 2);
      i = end === -1 ? source.length : end + 1;
      continue;
    }
    const gt = findTagEnd(source, lt);
    const inner = source.slice(lt + 1, gt);
    if (inner.startsWith('/')) {
      const tag = inner.slice(1).trim();
      const current = stack.pop();
      if (!current || current.tag !== tag) {
        throw new Error(`unexpected closing tag </${tag}>`);
      }
    } else {
      const selfClosing = inner.endsWith('/');
      const body = selfClosing ? inner.slice(0, -1) : inner;
      const space = body.search(/\s/);
      const tag = (space === -1 ? body : body.slice(0, space)).trim();
      const element: MutableElement = {
        tag,
        attrs: parseAttrs(space === -1 ? '' : body.slice(space)),
        children: [],
        text: '',
      };
      stack[stack.length - 1]!.children.push(element);
      if (!selfClosing) stack.push(element);
    }
    i = gt + 1;
  }
  if (stack.length !== 1) throw new Error('unclosed XML element');
  const document = root.children[0];
  if (!document) throw new Error('empty XML document');
  return document;
}

/** Depth-first elements with the given tag, in document order. */
export function elementsByTag(element: XmlElement, tag: string): XmlElement[] {
  const found: XmlElement[] = [];
  const visit = (node: XmlElement): void => {
    for (const child of node.children) {
      if (child.tag === tag) found.push(child);
      visit(child);
    }
  };
  visit(element);
  return found;
}
