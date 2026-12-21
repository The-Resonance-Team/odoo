/**
 * Minimal XML reader for the pinned Odoo data files: elements, attributes and
 * text, no namespaces and no document-type tricks. Odoo's data files are plain
 * XML, so this keeps the generators dependency-free.
 */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: XmlElement[];
  text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decode(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ENTITIES[name] ?? _);
}

function tagEnd(source: string, start: number): number {
  let quote: string | null = null;
  for (let i = start + 1; i < source.length; i += 1) {
    const c = source[i];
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

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([\w.:-]+)\s*=\s*"([^"]*)"/g;
  for (let m = re.exec(raw); m; m = re.exec(raw)) attrs[m[1] as string] = decode(m[2] as string);
  return attrs;
}

/** Parse a document and return its root element. */
export function parseXml(source: string): XmlElement {
  const root: XmlElement = { tag: '#root', attrs: {}, children: [], text: '' };
  const stack: XmlElement[] = [root];
  let i = 0;
  while (i < source.length) {
    const lt = source.indexOf('<', i);
    const top = stack[stack.length - 1] as XmlElement;
    if (lt < 0) {
      top.text += decode(source.slice(i));
      break;
    }
    if (lt > i) top.text += decode(source.slice(i, lt));
    if (source.startsWith('<!--', lt)) {
      i = source.indexOf('-->', lt) + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      i = source.indexOf('?>', lt) + 2;
      continue;
    }
    if (source.startsWith('<!', lt)) {
      i = source.indexOf('>', lt) + 1;
      continue;
    }
    const end = tagEnd(source, lt);
    const raw = source.slice(lt + 1, end).trim();
    if (raw.startsWith('/')) {
      if (stack.length === 1) throw new Error(`unbalanced closing tag </${raw.slice(1)}>`);
      stack.pop();
    } else {
      const selfClosing = raw.endsWith('/');
      const body = selfClosing ? raw.slice(0, -1).trimEnd() : raw;
      const space = body.search(/\s/);
      const tag = space < 0 ? body : body.slice(0, space);
      const element: XmlElement = {
        tag,
        attrs: parseAttrs(space < 0 ? '' : body.slice(space)),
        children: [],
        text: '',
      };
      top.children.push(element);
      if (!selfClosing) stack.push(element);
    }
    i = end + 1;
  }
  if (stack.length !== 1) throw new Error('unbalanced XML document');
  return root;
}
