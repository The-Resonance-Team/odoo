/** Minimal XML element tree for the Odoo data files (elements, attributes, text). */
export interface XmlElement {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  readonly text: string;
}

interface MutableElement {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: MutableElement[];
  text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    }
    if (body.startsWith('#')) {
      return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    }
    return ENTITIES[body] ?? whole;
  });
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_:][-A-Za-z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
  for (const match of source.matchAll(re)) {
    attrs[match[1] as string] = decodeEntities(match[3] ?? match[4] ?? '');
  }
  return attrs;
}

/** Parses a well-formed XML document into its root element. */
export function parseXml(source: string): XmlElement {
  const stack: MutableElement[] = [{ name: '#document', attrs: {}, children: [], text: '' }];
  let i = 0;
  const n = source.length;

  const current = (): MutableElement => stack[stack.length - 1] as MutableElement;

  while (i < n) {
    if (source.startsWith('<!--', i)) {
      const end = source.indexOf('-->', i + 4);
      i = end === -1 ? n : end + 3;
      continue;
    }
    if (source.startsWith('<?', i)) {
      const end = source.indexOf('?>', i + 2);
      i = end === -1 ? n : end + 2;
      continue;
    }
    if (source[i] === '<') {
      const end = source.indexOf('>', i + 1);
      if (end === -1) throw new Error('unterminated XML tag');
      const raw = source.slice(i + 1, end).trim();
      i = end + 1;
      if (raw.startsWith('/')) {
        const top = stack.pop();
        if (!top) throw new Error(`unexpected closing tag ${raw}`);
        current().children.push(top);
        continue;
      }
      const selfClosing = raw.endsWith('/');
      const body = selfClosing ? raw.slice(0, -1) : raw;
      const space = body.search(/\s/);
      const name = space === -1 ? body : body.slice(0, space);
      const attrs = space === -1 ? {} : parseAttrs(body.slice(space));
      const element: MutableElement = { name, attrs, children: [], text: '' };
      if (selfClosing) {
        current().children.push(element);
      } else {
        stack.push(element);
      }
      continue;
    }
    const next = source.indexOf('<', i);
    const raw = source.slice(i, next === -1 ? n : next);
    const text = decodeEntities(raw);
    if (text.trim() !== '') current().text += text;
    i = next === -1 ? n : next;
  }
  if (stack.length !== 1) throw new Error('unclosed XML element');
  const root = stack[0] as MutableElement;
  const first = root.children[0];
  if (!first) throw new Error('empty XML document');
  return first;
}

/** Direct child elements of `element` named `name`. */
export function childElements(element: XmlElement, name: string): readonly XmlElement[] {
  return element.children.filter((child) => child.name === name);
}
