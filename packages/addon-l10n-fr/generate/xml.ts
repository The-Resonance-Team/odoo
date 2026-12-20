/** Tiny XML tokenizer enough for Odoo's record data files (no namespaces, no DTD merges). */
export interface XmlNode {
  readonly name: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
  readonly text: string;
}

interface MutableNode {
  name: string;
  attributes: Record<string, string>;
  children: MutableNode[];
  text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

export function decodeXmlEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, entity: string) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(parseInt(entity.slice(1), 10));
    return ENTITIES[entity] ?? whole;
  });
}

const TOKEN_RE =
  /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<!\w[^>]*>|<\/[A-Za-z_][\w.:-]*\s*>|<[A-Za-z_][\w.:-]*(?:\s[^>]*?)?\/?>/g;

const ATTR_RE = /([\w.:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g;

/** Parse a document into a synthetic root whose children are the top-level elements. */
export function parseXml(source: string): XmlNode {
  const root: MutableNode = { name: '#document', attributes: {}, children: [], text: '' };
  const stack: MutableNode[] = [root];
  let lastIndex = 0;
  for (const match of source.matchAll(TOKEN_RE)) {
    const index = match.index ?? 0;
    const between = source.slice(lastIndex, index);
    if (between) (stack[stack.length - 1] as MutableNode).text += decodeXmlEntities(between);
    lastIndex = index + match[0].length;
    const token = match[0];
    if (
      token.startsWith('<!--') ||
      token.startsWith('<?') ||
      (/^<!\w/.test(token) && !token.startsWith('<![CDATA['))
    ) {
      continue;
    }
    if (token.startsWith('<![CDATA[')) {
      (stack[stack.length - 1] as MutableNode).text += match[1] ?? '';
      continue;
    }
    if (token.startsWith('</')) {
      stack.pop();
      continue;
    }
    const nameMatch = /^<([A-Za-z_][\w.:-]*)/.exec(token);
    if (!nameMatch) continue;
    const node: MutableNode = {
      name: nameMatch[1] as string,
      attributes: {},
      children: [],
      text: '',
    };
    for (const attr of token.matchAll(ATTR_RE)) {
      node.attributes[attr[1] as string] = decodeXmlEntities(attr[3] ?? attr[4] ?? '');
    }
    (stack[stack.length - 1] as MutableNode).children.push(node);
    if (!token.endsWith('/>')) stack.push(node);
  }
  return root;
}

/** Direct child elements with the given name. */
export function childrenNamed(node: XmlNode, name: string): XmlNode[] {
  return node.children.filter((child) => child.name === name);
}

/** First direct child element with the given name. */
export function childNamed(node: XmlNode, name: string): XmlNode | undefined {
  return node.children.find((child) => child.name === name);
}

/** Every descendant element with the given name, in document order. */
export function descendantsNamed(node: XmlNode, name: string): XmlNode[] {
  const result: XmlNode[] = [];
  for (const child of node.children) {
    if (child.name === name) result.push(child);
    result.push(...descendantsNamed(child, name));
  }
  return result;
}
