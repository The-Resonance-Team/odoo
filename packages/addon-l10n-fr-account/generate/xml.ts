/**
 * Minimal XML reader for the Odoo data files this port generates from.
 *
 * It only needs what Odoo's own data files use: elements with attributes,
 * text, nested elements, comments, the XML declaration and CDATA. Every
 * element keeps the line it starts on so generated data can cite its source.
 */

export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  children: XmlElement[];
  text: string;
  /** 1-based line of the opening tag. */
  readonly line: number;
}

const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<[^>]*>|[^<]+/g;
const OPEN_TAG = /^<\s*([A-Za-z_][\w.:-]*)/;
const ATTR = /([\w.:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, '&');
}

function attrsOf(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of tag.matchAll(ATTR)) {
    attrs[match[1]!] = decodeEntities(match[3] ?? match[4] ?? '');
  }
  return attrs;
}

/** Parse an XML document and return its single root element. */
export function parseXml(source: string): XmlElement {
  const root: XmlElement = { tag: '#document', attrs: {}, children: [], text: '', line: 1 };
  const stack: XmlElement[] = [root];
  let line = 1;
  let last = 0;
  const advance = (to: number): void => {
    for (let index = last; index < to; index += 1) {
      if (source[index] === '\n') line += 1;
    }
    last = to;
  };
  for (const match of source.matchAll(TOKEN)) {
    const token = match[0];
    const start = match.index!;
    advance(start);
    const startLine = line;
    advance(start + token.length);
    if (token.startsWith('<!--') || token.startsWith('<?') || token.startsWith('<!')) {
      if (token.startsWith('<![CDATA[')) {
        const current = stack[stack.length - 1]!;
        current.text += token.slice(9, -3);
      }
      continue;
    }
    if (token.startsWith('</')) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    if (!token.startsWith('<')) {
      stack[stack.length - 1]!.text += decodeEntities(token);
      continue;
    }
    const tag = OPEN_TAG.exec(token)?.[1];
    if (!tag) continue;
    const element: XmlElement = {
      tag,
      attrs: attrsOf(token),
      children: [],
      text: '',
      line: startLine,
    };
    stack[stack.length - 1]!.children.push(element);
    if (!/\/>\s*$/.test(token)) stack.push(element);
  }
  const document = root.children[0];
  if (!document) throw new Error('empty XML document');
  return document;
}
