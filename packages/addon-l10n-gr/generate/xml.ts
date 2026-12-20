/**
 * Minimal XML reader for the Odoo data files: elements, attributes, text and
 * the five predefined entities plus numeric character references. Comments,
 * the XML declaration and processing instructions are skipped; a DOCTYPE is
 * not supported (the chart data has none).
 */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlChild[];
}

export type XmlChild = XmlElement | XmlText;

export interface XmlText {
  readonly text: string;
}

export function isElement(child: XmlChild): child is XmlElement {
  return 'tag' in child;
}

export function childElements(element: XmlElement, tag?: string): XmlElement[] {
  return element.children.filter(
    (child): child is XmlElement => isElement(child) && (tag === undefined || child.tag === tag),
  );
}

export function textContent(element: XmlElement): string {
  return element.children
    .map((child) => (isElement(child) ? textContent(child) : child.text))
    .join('');
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-z]+);/g, (whole, entity: string) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return ENTITIES[entity] ?? whole;
  });
}

function parseAttrs(source: string, from: number, to: number): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_:][-A-Za-z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
  const slice = source.slice(from, to);
  for (const match of slice.matchAll(re)) {
    attrs[match[1] as string] = decode(match[3] ?? match[4] ?? '');
  }
  return attrs;
}

/** Parse a whole XML document, returning its root element. */
export function parseXml(source: string): XmlElement {
  let i = 0;
  const n = source.length;
  const stack: { tag: string; attrs: Record<string, string>; children: XmlChild[] }[] = [];
  let root: XmlElement | null = null;

  const pushText = (text: string): void => {
    if (!text) return;
    const top = stack[stack.length - 1];
    if (top) top.children.push({ text: decode(text) });
  };

  while (i < n) {
    const lt = source.indexOf('<', i);
    if (lt < 0) {
      pushText(source.slice(i));
      break;
    }
    pushText(source.slice(i, lt));
    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt + 4);
      i = end < 0 ? n : end + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      const end = source.indexOf('?>', lt + 2);
      i = end < 0 ? n : end + 2;
      continue;
    }
    if (source.startsWith('<!', lt)) {
      const end = source.indexOf('>', lt + 2);
      i = end < 0 ? n : end + 1;
      continue;
    }
    const gt = findTagEnd(source, lt + 1);
    if (gt < 0) throw new Error('unterminated XML tag');
    const raw = source.slice(lt + 1, gt);
    i = gt + 1;
    if (raw.startsWith('/')) {
      const closed = stack.pop();
      if (!closed) throw new Error('unexpected XML close tag');
      const element: XmlElement = {
        tag: closed.tag,
        attrs: closed.attrs,
        children: closed.children,
      };
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(element);
      else root = element;
      continue;
    }
    const selfClosing = raw.endsWith('/');
    const body = selfClosing ? raw.slice(0, -1) : raw;
    const nameMatch = /^([A-Za-z_:][-A-Za-z0-9_:.]*)/.exec(body);
    if (!nameMatch) throw new Error(`bad XML tag: <${raw}>`);
    const tag = nameMatch[1] as string;
    const attrs = parseAttrs(body, nameMatch[0].length, body.length);
    if (selfClosing) {
      const element: XmlElement = { tag, attrs, children: [] };
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(element);
      else root = element;
    } else {
      stack.push({ tag, attrs, children: [] });
    }
  }
  if (stack.length > 0) throw new Error('unclosed XML element');
  if (!root) throw new Error('no XML root');
  return root;
}

/** The closing `>` of a start tag, skipping `>` inside quoted attribute values. */
function findTagEnd(source: string, from: number): number {
  let quote = '';
  for (let i = from; i < source.length; i += 1) {
    const c = source[i];
    if (quote) {
      if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if (c === '>') return i;
  }
  return -1;
}
