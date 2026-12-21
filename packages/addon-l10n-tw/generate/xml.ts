/**
 * Minimal XML reader for the pinned Odoo data files (no DTD, no namespaces).
 *
 * It keeps a node's own text separate from its children, like ElementTree's
 * `node.text`: Odoo's XML loader reads a field's text with `node.text or ''`
 * and does NOT strip it (odoo/tools/convert.py:_eval_xml), so the leading
 * space of a formula such as " P VAT EX 73" survives.
 */

export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
  /** Text before the first child element, entity-decoded and not trimmed. */
  readonly text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

export function decodeXml(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (match, body: string) => {
    if (body.startsWith('#x')) return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    if (body.startsWith('#')) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? match;
  });
}

interface Frame {
  readonly tag: string;
  readonly attrs: Record<string, string>;
  readonly children: XmlNode[];
  readonly text: string[];
}

function tagEnd(text: string, start: number): number {
  let quote: string | null = null;
  for (let i = start + 1; i < text.length; i += 1) {
    const c = text[i] as string;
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

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([^\s=/>]+)\s*=\s*"([^"]*)"/g;
  for (let m = re.exec(source); m; m = re.exec(source)) {
    attrs[m[1] as string] = decodeXml(m[2] as string);
  }
  return attrs;
}

export function parseXml(text: string): XmlNode {
  const stack: Frame[] = [];
  let root: XmlNode | null = null;

  const appendText = (raw: string): void => {
    const top = stack[stack.length - 1];
    if (top) top.text.push(raw);
  };
  const finish = (frame: Frame): XmlNode => ({
    tag: frame.tag,
    attrs: frame.attrs,
    children: frame.children,
    text: decodeXml(frame.text.join('')),
  });

  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf('<', i);
    if (lt === -1) {
      appendText(text.slice(i));
      break;
    }
    if (lt > i) appendText(text.slice(i, lt));
    if (text.startsWith('<!--', lt)) {
      i = text.indexOf('-->', lt) + 3;
      continue;
    }
    if (text.startsWith('<?', lt)) {
      i = text.indexOf('?>', lt) + 2;
      continue;
    }
    if (text.startsWith('<!', lt)) {
      i = tagEnd(text, lt) + 1;
      continue;
    }
    const end = tagEnd(text, lt);
    const raw = text.slice(lt + 1, end);
    i = end + 1;
    if (raw.startsWith('/')) {
      const frame = stack.pop();
      if (!frame) throw new Error('unbalanced XML close tag');
      const node = finish(frame);
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(node);
      else if (!root) root = node;
      continue;
    }
    const selfClosing = raw.endsWith('/');
    const body = selfClosing ? raw.slice(0, -1) : raw;
    const name = /^[^\s/>]+/.exec(body);
    if (!name) throw new Error('XML tag without a name');
    const frame: Frame = {
      tag: name[0],
      attrs: parseAttrs(body.slice(name[0].length)),
      children: [],
      text: [],
    };
    if (selfClosing) {
      const node = finish(frame);
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(node);
      else if (!root) root = node;
    } else {
      stack.push(frame);
    }
  }
  if (stack.length > 0) throw new Error('unclosed XML tag');
  if (!root) throw new Error('empty XML document');
  return root;
}
