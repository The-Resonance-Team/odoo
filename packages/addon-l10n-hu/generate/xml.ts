/**
 * Minimal XML reader for the pinned Odoo data files.
 *
 * The data is regular: elements, double-quoted attributes, text and no
 * comments, CDATA, entities beyond the five predefined ones or self-closing
 * tags with content. It is a generator-time tool only; nothing at runtime
 * parses XML.
 */
export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
  /** Concatenated direct text, trimmed. */
  readonly text: string;
}

const TOKEN = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+="[^"]*")*)\s*(\/?)>/g;
const ATTR = /([\w.:-]+)="([^"]*)"/g;
const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decode(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ENTITIES[name] as string);
}

interface MutableNode {
  tag: string;
  attrs: Record<string, string>;
  children: MutableNode[];
  text: string;
}

export function parseXml(source: string): XmlNode {
  const root: MutableNode = { tag: '#root', attrs: {}, children: [], text: '' };
  const stack: MutableNode[] = [root];
  let last = 0;
  for (const match of source.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    const between = source.slice(last, index);
    if (between.trim()) {
      const current = stack[stack.length - 1] as MutableNode;
      current.text += decode(between.trim());
    }
    last = index + match[0].length;
    const [, closing, tag, attrText, selfClosing] = match;
    if (closing) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const attr of (attrText ?? '').matchAll(ATTR)) {
      attrs[attr[1] as string] = decode(attr[2] as string);
    }
    const node: MutableNode = { tag: tag as string, attrs, children: [], text: '' };
    (stack[stack.length - 1] as MutableNode).children.push(node);
    if (!selfClosing) stack.push(node);
  }
  return root;
}

/** Depth-first children of a node, optionally filtered by tag. */
export function childNodes(node: XmlNode, tag?: string): XmlNode[] {
  return node.children.filter((child) => !tag || child.tag === tag);
}

/** The first descendant with the given tag, depth-first. */
export function findNode(node: XmlNode, tag: string): XmlNode | null {
  for (const child of node.children) {
    if (child.tag === tag) return child;
    const found = findNode(child, tag);
    if (found) return found;
  }
  return null;
}
