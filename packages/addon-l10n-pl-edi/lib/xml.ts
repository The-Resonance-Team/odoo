// A small, namespace-agnostic XML reader for the FA(3) documents this addon
// imports. Odoo uses lxml and matches every element by its local name
// ('{*}Tag'); this reader exposes the same lookup shape for the subset of XML
// found in KSeF invoices: elements, attributes, text, CDATA, comments, the
// declaration and entity references. It is infrastructure, not a ported Odoo
// method: the ported behavior on top of it is in bill-import.ts and qr.ts.

export interface XmlElement {
  /** Qualified name as written, e.g. 'etd:NIP'. */
  readonly name: string;
  /** Name after the prefix, e.g. 'NIP'. */
  readonly localName: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  /** Concatenated direct text content (entities decoded, CDATA raw). */
  readonly text: string;
}

interface MutableNode {
  name: string;
  attributes: Record<string, string>;
  children: MutableNode[];
  text: string;
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith('#x')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    }
    return NAMED_ENTITIES[entity] ?? match;
  });
}

function localNameOf(name: string): string {
  const colon = name.indexOf(':');
  return colon === -1 ? name : name.slice(colon + 1);
}

function findTagEnd(source: string, start: number): number {
  let quote: string | null = null;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index];
    if (quote) {
      if (char === quote) {
        quote = null;
      }
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '>') {
      return index;
    }
  }
  return -1;
}

/**
 * Parse an XML document into its root element. Malformed documents throw.
 * Namespaces are recorded only as written; lookups use local names.
 */
export function parseXml(source: string): XmlElement {
  const stack: MutableNode[] = [];
  const roots: MutableNode[] = [];
  let index = 0;

  const appendText = (raw: string, decode: boolean): void => {
    const current = stack[stack.length - 1];
    if (current) {
      current.text += decode ? decodeEntities(raw) : raw;
    }
  };

  while (index < source.length) {
    const open = source.indexOf('<', index);
    if (open === -1) {
      appendText(source.slice(index), true);
      break;
    }
    if (open > index) {
      appendText(source.slice(index, open), true);
    }
    if (source.startsWith('<!--', open)) {
      const end = source.indexOf('-->', open + 4);
      if (end === -1) throw new Error('Unterminated XML comment');
      index = end + 3;
      continue;
    }
    if (source.startsWith('<?', open)) {
      const end = source.indexOf('?>', open + 2);
      if (end === -1) throw new Error('Unterminated XML declaration');
      index = end + 2;
      continue;
    }
    if (source.startsWith('<![CDATA[', open)) {
      const end = source.indexOf(']]>', open + 9);
      if (end === -1) throw new Error('Unterminated CDATA section');
      appendText(source.slice(open + 9, end), false);
      index = end + 3;
      continue;
    }
    if (source.startsWith('<!', open)) {
      const end = source.indexOf('>', open + 2);
      if (end === -1) throw new Error('Unterminated XML declaration');
      index = end + 1;
      continue;
    }
    const close = findTagEnd(source, open + 1);
    if (close === -1) throw new Error('Unterminated XML tag');
    const body = source.slice(open + 1, close);
    if (body.startsWith('/')) {
      const name = body.slice(1).trim();
      const node = stack.pop();
      if (!node || node.name !== name) {
        throw new Error(`Mismatched XML closing tag: ${name}`);
      }
    } else {
      const selfClosing = body.trimEnd().endsWith('/');
      const content = selfClosing ? body.trimEnd().slice(0, -1) : body;
      const nameMatch = /^([^\s/>]+)/.exec(content);
      if (!nameMatch) throw new Error('Empty XML tag');
      const name = nameMatch[1];
      const attributes: Record<string, string> = {};
      for (const match of content
        .slice(name.length)
        .matchAll(/([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) {
        attributes[match[1]] = decodeEntities(match[3] ?? match[4] ?? '');
      }
      const node: MutableNode = { name, attributes, children: [], text: '' };
      const parent = stack[stack.length - 1];
      if (parent) {
        parent.children.push(node);
      } else {
        roots.push(node);
      }
      if (!selfClosing) {
        stack.push(node);
      }
    }
    index = close + 1;
  }

  if (stack.length > 0 || roots.length !== 1) {
    throw new Error('The XML document does not have exactly one root element');
  }

  const freeze = (node: MutableNode): XmlElement => ({
    name: node.name,
    localName: localNameOf(node.name),
    attributes: Object.freeze({ ...node.attributes }),
    children: Object.freeze(node.children.map(freeze)),
    text: node.text,
  });
  return freeze(roots[0]);
}

/** Direct child with this local name, like lxml's find('{*}Name'). */
export function findChild(element: XmlElement, localName: string): XmlElement | null {
  return element.children.find((child) => child.localName === localName) ?? null;
}

/** Follow direct children by local name, like find('{*}A/{*}B'). */
export function findPath(element: XmlElement, ...localNames: readonly string[]): XmlElement | null {
  let current: XmlElement | null = element;
  for (const localName of localNames) {
    if (!current) return null;
    current = findChild(current, localName);
  }
  return current;
}

/** Direct children with this local name, like lxml's findall('{*}Name'). */
export function findAll(element: XmlElement, localName: string): XmlElement[] {
  return element.children.filter((child) => child.localName === localName);
}

/**
 * Text of the element at a direct-child path, or null when a step is missing
 * or the element is empty (lxml gives None for an empty element's text).
 */
export function pathText(element: XmlElement, ...localNames: readonly string[]): string | null {
  const text = findPath(element, ...localNames)?.text;
  return text ? text : null;
}

/** Attribute value by written name, or null. */
export function attribute(element: XmlElement, name: string): string | null {
  return element.attributes[name] ?? null;
}
