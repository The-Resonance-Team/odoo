/** Minimal XML parser for the pinned Odoo data files (elements, attributes, text, entities). */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
}

export type XmlNode = XmlElement | string;

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decode(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    }
    if (body.startsWith('#')) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? whole;
  });
}

/** Index just past the '>' closing a tag, ignoring '>' inside quoted attribute values. */
function tagEnd(text: string, from: number): number {
  let quote: string | null = null;
  for (let i = from; i < text.length; i += 1) {
    const c = text[i] as string;
    if (quote !== null) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === '>') {
      return i;
    }
  }
  throw new Error('unterminated XML tag');
}

function parseTag(body: string): { tag: string; attrs: Record<string, string> } {
  const match = /^([^\s/]+)([\s\S]*)$/.exec(body);
  if (!match) throw new Error(`malformed XML tag: <${body}>`);
  const tag = match[1] as string;
  const attrs: Record<string, string> = {};
  const rest = match[2] as string;
  const attr = /([^\s=]+)\s*=\s*"([^"]*)"|([^\s=]+)\s*=\s*'([^']*)'/g;
  let found: RegExpExecArray | null;
  while ((found = attr.exec(rest)) !== null) {
    const name = (found[1] ?? found[3]) as string;
    attrs[name] = decode(found[2] ?? found[4] ?? '');
  }
  return { tag, attrs };
}

export function parseXml(text: string): XmlElement {
  const stack: { tag: string; attrs: Record<string, string>; children: XmlNode[] }[] = [];
  let root: XmlElement | null = null;
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf('<', i);
    if (lt < 0) break;
    const between = text.slice(i, lt);
    if (between.trim() !== '') stack[stack.length - 1]?.children.push(decode(between));
    if (text.startsWith('<!--', lt)) {
      i = text.indexOf('-->', lt) + 3;
      continue;
    }
    if (text.startsWith('<?', lt)) {
      i = text.indexOf('?>', lt) + 2;
      continue;
    }
    if (text.startsWith('<!', lt)) {
      i = text.indexOf('>', lt) + 1;
      continue;
    }
    const gt = tagEnd(text, lt + 1);
    const raw = text.slice(lt + 1, gt);
    if (raw.startsWith('/')) {
      stack.pop();
    } else {
      const selfClosing = raw.endsWith('/');
      const { tag, attrs } = parseTag(selfClosing ? raw.slice(0, -1) : raw);
      const element = { tag, attrs, children: [] as XmlNode[] };
      if (stack.length > 0) {
        stack[stack.length - 1]?.children.push(element);
      } else if (root === null) {
        root = element;
      } else {
        throw new Error('multiple XML roots');
      }
      if (!selfClosing) stack.push(element);
    }
    i = gt + 1;
  }
  if (root === null) throw new Error('empty XML document');
  return root;
}
