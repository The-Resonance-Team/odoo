/**
 * Minimal XML reader for the pinned Odoo data files: elements, attributes,
 * text and standard entities. Good enough for the regular record/field XML
 * the KR reports use; it keeps text only before the first child element, like
 * ElementTree's node.text.
 */
export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: XmlNode[];
  text: string;
}

const decodeEntities = (value: string): string =>
  value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&');

export function parseXml(source: string): XmlNode[] {
  const roots: XmlNode[] = [];
  const stack: XmlNode[] = [];
  let index = 0;
  const appendText = (text: string): void => {
    const top = stack[stack.length - 1];
    if (top && top.children.length === 0) top.text += text;
  };
  while (index < source.length) {
    const lt = source.indexOf('<', index);
    if (lt === -1) {
      appendText(source.slice(index));
      break;
    }
    if (lt > index) appendText(source.slice(index, lt));
    if (source.startsWith('<!--', lt)) {
      index = source.indexOf('-->', lt) + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      index = source.indexOf('?>', lt) + 2;
      continue;
    }
    if (source.startsWith('<!', lt)) {
      index = source.indexOf('>', lt) + 1;
      continue;
    }
    if (source.startsWith('</', lt)) {
      stack.pop();
      index = source.indexOf('>', lt) + 1;
      continue;
    }
    let end = lt + 1;
    let quote: string | null = null;
    while (end < source.length) {
      const c = source[end] as string;
      if (quote) {
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'") {
        quote = c;
      } else if (c === '>') {
        break;
      }
      end += 1;
    }
    const raw = source.slice(lt + 1, end);
    const selfClosing = raw.endsWith('/');
    const inner = selfClosing ? raw.slice(0, -1) : raw;
    const tag = /^([\w:.-]+)/.exec(inner)?.[1] ?? '';
    const attrs: Record<string, string> = {};
    const attrRe = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    for (let match = attrRe.exec(inner); match; match = attrRe.exec(inner)) {
      attrs[match[1] as string] = decodeEntities(match[2] ?? match[3] ?? '');
    }
    const node: XmlNode = { tag, attrs, children: [], text: '' };
    const parent = stack[stack.length - 1];
    if (parent) parent.children.push(node);
    else roots.push(node);
    if (!selfClosing) stack.push(node);
    index = end + 1;
  }
  return roots;
}
