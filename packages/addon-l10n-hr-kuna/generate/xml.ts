/**
 * Minimal XML tree parser for the pinned Odoo data files: elements,
 * attributes, text and CDATA. Comments and processing instructions are
 * dropped; the five predefined entities are decoded. No namespaces,
 * DTDs or mixed-content ordering beyond concatenated text.
 */
export interface XmlNode {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: XmlNode[];
  readonly text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decode(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ENTITIES[name] ?? '');
}

interface MutableNode {
  name: string;
  attrs: Record<string, string>;
  children: MutableNode[];
  text: string;
}

export function parseXml(source: string): XmlNode {
  const root: MutableNode = { name: '#document', attrs: {}, children: [], text: '' };
  const stack: MutableNode[] = [root];
  const token =
    /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([\w.:-]+)((?:\s+[\w.:-]+\s*=\s*"[^"]*")*)\s*(\/?)>|([^<]+)/g;
  for (let match = token.exec(source); match; match = token.exec(source)) {
    const [, cdata, closing, name, rawAttrs, selfClosing, text] = match;
    const current = stack[stack.length - 1];
    if (!current) break;
    if (cdata !== undefined) {
      current.text += cdata;
    } else if (text !== undefined) {
      current.text += decode(text);
    } else if (name !== undefined) {
      if (closing) {
        if (stack.length > 1) stack.pop();
        continue;
      }
      const attrs: Record<string, string> = {};
      for (const attr of rawAttrs?.matchAll(/([\w.:-]+)\s*=\s*"([^"]*)"/g) ?? []) {
        attrs[attr[1] as string] = decode(attr[2] as string);
      }
      const node: MutableNode = { name, attrs, children: [], text: '' };
      current.children.push(node);
      if (!selfClosing) stack.push(node);
    }
  }
  return root;
}

export function elements(node: XmlNode, name: string): readonly XmlNode[] {
  return node.children.filter((child) => child.name === name);
}

export function childText(node: XmlNode, name: string): string | null {
  const child = node.children.find((c) => c.name === name);
  return child ? child.text.trim() : null;
}
