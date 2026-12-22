/**
 * Minimal XML reader for Odoo data files: elements, attributes and text.
 *
 * Only what the one-off report generator needs: no namespaces, no DTD, no
 * processing instructions beyond skipping them. Odoo data files are plain
 * nested <record>/<field> trees.
 */
export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: XmlNode[];
  text: string;
}

const decodeEntities = (value: string): string =>
  value.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (_match, entity: string) => {
    if (entity === 'amp') return '&';
    if (entity === 'lt') return '<';
    if (entity === 'gt') return '>';
    if (entity === 'quot') return '"';
    if (entity === 'apos') return "'";
    if (entity.startsWith('#x')) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
  });

function findTagEnd(source: string, from: number): number {
  let quote: string | null = null;
  for (let i = from + 1; i < source.length; i += 1) {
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
  const re = /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  for (const match of raw.matchAll(re)) {
    const name = match[1] as string;
    attrs[name] = decodeEntities(match[3] ?? match[4] ?? '');
  }
  return attrs;
}

/** Parse an XML document into a synthetic #document root. */
export function parseXml(source: string): XmlNode {
  const root: XmlNode = { tag: '#document', attrs: {}, children: [], text: '' };
  const stack: XmlNode[] = [root];
  let i = 0;
  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt < 0) {
      appendText(stack[stack.length - 1] as XmlNode, source.slice(i));
      break;
    }
    if (lt > i) appendText(stack[stack.length - 1] as XmlNode, source.slice(i, lt));
    if (source.startsWith('<?', lt)) {
      i = source.indexOf('?>', lt) + 2;
      continue;
    }
    if (source.startsWith('<!--', lt)) {
      i = source.indexOf('-->', lt) + 3;
      continue;
    }
    const gt = findTagEnd(source, lt);
    const raw = source.slice(lt + 1, gt);
    if (raw.startsWith('/')) {
      const name = raw.slice(1).trim();
      const top = stack[stack.length - 1] as XmlNode;
      if (top.tag !== name) throw new Error(`mismatched closing tag </${name}> for <${top.tag}>`);
      stack.pop();
    } else {
      const selfClosing = raw.endsWith('/');
      const body = selfClosing ? raw.slice(0, -1) : raw;
      const space = body.search(/\s/);
      const tag = space < 0 ? body : body.slice(0, space);
      const node: XmlNode = {
        tag,
        attrs: parseAttrs(space < 0 ? '' : body.slice(space)),
        children: [],
        text: '',
      };
      (stack[stack.length - 1] as XmlNode).children.push(node);
      if (!selfClosing) stack.push(node);
    }
    i = gt + 1;
  }
  if (stack.length !== 1) throw new Error('unclosed XML element');
  return root;
}

function appendText(node: XmlNode, raw: string): void {
  node.text += decodeEntities(raw);
}

/** Direct children with a tag. */
export function childrenOf(node: XmlNode, tag: string): XmlNode[] {
  return node.children.filter((child) => child.tag === tag);
}

/** Trimmed text content of an element, entities decoded. */
export function textOf(node: XmlNode): string {
  const inner =
    node.children.length === 0 ? node.text : node.text + node.children.map(textOf).join('');
  return inner.trim();
}
