/**
 * Minimal XML element tree for the Odoo data files the generators read.
 *
 * Only elements, attributes and text are modelled (no namespaces, entities or
 * CDATA): the l10n_cy data file is plain Odoo record XML.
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

const ATTR = /([\w.:@-]+)\s*=\s*"([^"]*)"/g;

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of source.matchAll(ATTR)) {
    attrs[match[1] as string] = match[2] as string;
  }
  return attrs;
}

/** Index of the '>' closing the tag that starts at `start`, ignoring quoted '>'. */
function findTagEnd(source: string, start: number): number {
  let quote = '';
  for (let i = start + 1; i < source.length; i += 1) {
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
  throw new Error('unterminated XML tag');
}

export function parseXml(source: string): XmlNode {
  const root: MutableNode = { tag: '#document', attrs: {}, children: [], text: '' };
  const stack: MutableNode[] = [root];
  let i = 0;
  while (i < source.length) {
    if (source.startsWith('<!--', i)) {
      i = source.indexOf('-->', i) + 3;
      continue;
    }
    if (source.startsWith('<?', i)) {
      i = source.indexOf('?>', i) + 2;
      continue;
    }
    if (source[i] === '<') {
      const end = findTagEnd(source, i);
      const raw = source.slice(i + 1, end).trim();
      if (raw.startsWith('/')) {
        stack.pop();
      } else {
        const selfClosing = raw.endsWith('/');
        const body = selfClosing ? raw.slice(0, -1).trim() : raw;
        const space = body.search(/\s/);
        const tag = space === -1 ? body : body.slice(0, space);
        const node: MutableNode = {
          tag,
          attrs: parseAttrs(space === -1 ? '' : body.slice(space)),
          children: [],
          text: '',
        };
        (stack[stack.length - 1] as MutableNode).children.push(node);
        if (!selfClosing) stack.push(node);
      }
      i = end + 1;
      continue;
    }
    const next = source.indexOf('<', i);
    const text = source.slice(i, next === -1 ? source.length : next);
    const top = stack[stack.length - 1] as MutableNode;
    top.text += text;
    i = next === -1 ? source.length : next;
  }
  return root;
}
