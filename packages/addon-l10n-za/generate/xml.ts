/**
 * Minimal XML element-tree parser for the Odoo data files read by this
 * generator. It handles the subset those files use: processing instructions,
 * comments, CDATA, attributes in either quote style, entity references and
 * self-closing tags. No namespace or DTD support.
 */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  readonly text: string;
}

interface MutableElement {
  readonly tag: string;
  readonly attrs: Record<string, string>;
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

function decode(source: string): string {
  return source.replace(/&(#x?[0-9a-fA-F]+|[a-z]+);/g, (match, body: string) => {
    if (body.startsWith('#x')) return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    if (body.startsWith('#')) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? match;
  });
}

function skipTo(source: string, marker: string, from: number): number {
  const at = source.indexOf(marker, from);
  if (at === -1) throw new Error(`unterminated construct, expected ${marker}`);
  return at + marker.length;
}

export function parseXml(source: string): XmlElement {
  const document: MutableElement = { tag: '#document', attrs: {}, children: [], text: '' };
  const stack: MutableElement[] = [document];
  const top = (): MutableElement => stack[stack.length - 1] as MutableElement;
  let pos = 0;
  while (pos < source.length) {
    const lt = source.indexOf('<', pos);
    if (lt === -1) {
      top().text += decode(source.slice(pos));
      break;
    }
    if (lt > pos) top().text += decode(source.slice(pos, lt));
    if (source.startsWith('<!--', lt)) {
      pos = skipTo(source, '-->', lt);
      continue;
    }
    if (source.startsWith('<?', lt)) {
      pos = skipTo(source, '?>', lt);
      continue;
    }
    if (source.startsWith('<![CDATA[', lt)) {
      const close = source.indexOf(']]>', lt);
      if (close === -1) throw new Error('unterminated CDATA');
      top().text += source.slice(lt + 9, close);
      pos = close + 3;
      continue;
    }
    if (source.startsWith('</', lt)) {
      pos = skipTo(source, '>', lt);
      stack.pop();
      continue;
    }
    let i = lt + 1;
    const nameStart = i;
    while (i < source.length && !/[\s/>]/.test(source[i] as string)) i += 1;
    const tag = source.slice(nameStart, i);
    const attrs: Record<string, string> = {};
    let selfClosing = false;
    for (;;) {
      while (i < source.length && /\s/.test(source[i] as string)) i += 1;
      const c = source[i];
      if (c === '>') {
        i += 1;
        break;
      }
      if (c === '/' && source[i + 1] === '>') {
        i += 2;
        selfClosing = true;
        break;
      }
      const attrStart = i;
      while (i < source.length && !/[\s=/>]/.test(source[i] as string)) i += 1;
      const name = source.slice(attrStart, i);
      while (i < source.length && /\s/.test(source[i] as string)) i += 1;
      if (source[i] !== '=') throw new Error(`malformed attribute ${name} in <${tag}>`);
      i += 1;
      while (i < source.length && /\s/.test(source[i] as string)) i += 1;
      const quote = source[i];
      if (quote !== '"' && quote !== "'") {
        throw new Error(`unquoted attribute ${name} in <${tag}>`);
      }
      i += 1;
      const valueStart = i;
      while (i < source.length && source[i] !== quote) i += 1;
      attrs[name] = decode(source.slice(valueStart, i));
      i += 1;
    }
    const element: MutableElement = { tag, attrs, children: [], text: '' };
    top().children.push(element);
    if (!selfClosing) stack.push(element);
    pos = i;
  }
  const roots = document.children;
  if (roots.length !== 1) throw new Error(`expected one root element, found ${roots.length}`);
  return roots[0] as XmlElement;
}
