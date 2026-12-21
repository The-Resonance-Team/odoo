/**
 * Minimal XML reader for Odoo data files: elements, attributes, text and the
 * five predefined entities. Comments and processing instructions are dropped.
 */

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

function decodeEntities(value: string): string {
  return value.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (_m, name: string) => {
    if (name === 'amp') return '&';
    if (name === 'lt') return '<';
    if (name === 'gt') return '>';
    if (name === 'quot') return '"';
    if (name === 'apos') return "'";
    const code = name.startsWith('#x') ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return String.fromCodePoint(code);
  });
}

export function parseXml(source: string): XmlNode {
  const root: MutableNode = { tag: '#root', attrs: {}, children: [], text: '' };
  const stack: MutableNode[] = [root];
  let i = 0;
  const n = source.length;
  while (i < n) {
    const lt = source.indexOf('<', i);
    const text = lt < 0 ? source.slice(i) : source.slice(i, lt);
    if (text.trim() !== '') {
      const top = stack[stack.length - 1];
      if (top) top.text += decodeEntities(text);
    }
    if (lt < 0) break;
    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt);
      i = end < 0 ? n : end + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      const end = source.indexOf('?>', lt);
      i = end < 0 ? n : end + 2;
      continue;
    }
    if (source.startsWith('<!', lt)) {
      const end = source.indexOf('>', lt);
      i = end < 0 ? n : end + 1;
      continue;
    }
    if (source.startsWith('</', lt)) {
      const end = source.indexOf('>', lt);
      stack.pop();
      i = end < 0 ? n : end + 1;
      continue;
    }
    const end = source.indexOf('>', lt);
    if (end < 0) break;
    let tagText = source.slice(lt + 1, end);
    const selfClosing = tagText.endsWith('/');
    if (selfClosing) tagText = tagText.slice(0, -1);
    const space = tagText.search(/\s/);
    const tag = space < 0 ? tagText : tagText.slice(0, space);
    const attrs: Record<string, string> = {};
    const attrRe = /([\w:-]+)\s*=\s*"([^"]*)"|([\w:-]+)\s*=\s*'([^']*)'/g;
    const attrSource = space < 0 ? '' : tagText.slice(space);
    let m: RegExpExecArray | null;
    while ((m = attrRe.exec(attrSource)) !== null) {
      attrs[(m[1] ?? m[3]) as string] = decodeEntities((m[2] ?? m[4]) as string);
    }
    const node: MutableNode = { tag, attrs, children: [], text: '' };
    const top = stack[stack.length - 1];
    if (top) top.children.push(node);
    if (!selfClosing) stack.push(node);
    i = end + 1;
  }
  return root;
}

/** Direct children of `node` with the given tag. */
export function childNodes(node: XmlNode, tag: string): XmlNode[] {
  return node.children.filter((c) => c.tag === tag);
}
