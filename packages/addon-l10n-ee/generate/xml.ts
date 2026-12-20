/**
 * Minimal Odoo data-XML reader: enough of the format for account report data
 * (elements, attributes and text). Odoo's own loader is odoo/tools/convert.py;
 * this only needs the record tree, so it keeps every element as a node.
 */
export interface XmlNode {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly text: string;
  readonly children: readonly XmlNode[];
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, entity: string) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return ENTITIES[entity] ?? whole;
  });
}

function parseAttrs(text: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of text.matchAll(/([A-Za-z_][\w.:-]*)="([^"]*)"/g)) {
    attrs[match[1] as string] = decodeEntities(match[2] as string);
  }
  return attrs;
}

interface MutableNode {
  name: string;
  attrs: Record<string, string>;
  text: string;
  children: MutableNode[];
}

/** Parse a document into a single synthetic root holding the top-level nodes. */
export function parseXml(source: string): XmlNode {
  const xml = source.replace(/<!--[\s\S]*?-->/g, '');
  const root: MutableNode = { name: '#root', attrs: {}, text: '', children: [] };
  const stack: MutableNode[] = [root];
  const tag = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[^<>]*?)?)(\/?)>/g;
  let last = 0;
  for (const match of xml.matchAll(tag)) {
    const index = match.index ?? 0;
    const text = xml.slice(last, index);
    if (text) stack[stack.length - 1]!.text += decodeEntities(text);
    last = index + (match[0] as string).length;
    const [, closing, name, attrText, selfClosing] = match;
    if (closing) {
      stack.pop();
      continue;
    }
    const node: MutableNode = {
      name: name as string,
      attrs: parseAttrs(attrText ?? ''),
      text: '',
      children: [],
    };
    stack[stack.length - 1]!.children.push(node);
    if (!selfClosing) stack.push(node);
  }
  return root;
}

/** Every <record> descendant, in document order. */
export function allRecords(node: XmlNode): XmlNode[] {
  const out: XmlNode[] = [];
  for (const child of node.children) {
    if (child.name === 'record') out.push(child);
    out.push(...allRecords(child));
  }
  return out;
}

/** Records nested directly under a node (e.g. inside a <field>); none when absent. */
export function childRecords(node: XmlNode | undefined): XmlNode[] {
  if (!node) return [];
  return node.children.filter((child) => child.name === 'record');
}

/** The direct <field name="..."> child, if any. */
export function fieldNode(record: XmlNode, name: string): XmlNode | undefined {
  return record.children.find((child) => child.name === 'field' && child.attrs.name === name);
}

export function fieldText(record: XmlNode, name: string): string | null {
  const field = fieldNode(record, name);
  if (!field) return null;
  return field.text.trim();
}
