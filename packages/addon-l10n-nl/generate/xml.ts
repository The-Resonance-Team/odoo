/**
 * Minimal XML reader for the pinned Odoo data files.
 *
 * The files are plain Odoo data XML: elements, quoted attributes, text and the
 * five predefined entities plus numeric character references. No namespaces,
 * CDATA, DTD or processing instructions beyond the declaration occur, so this
 * reader handles exactly that and throws on anything else instead of guessing.
 */

export interface XmlElement {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
}

export type XmlNode = XmlElement | string;

const NAME_CHAR = /[A-Za-z0-9_.:-]/;
const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(text: string, where: string): string {
  return text.replace(/&(#x?[0-9A-Fa-f]+|[A-Za-z]+);/g, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    }
    const decoded = ENTITIES[entity];
    if (decoded === undefined) throw new Error(`${where}: unknown XML entity ${match}`);
    return decoded;
  });
}

/** Parse one XML document and return its root element. */
export function parseXml(source: string): XmlElement {
  let pos = 0;

  const fail = (message: string): never => {
    throw new Error(`XML at offset ${pos}: ${message}`);
  };

  const skipMisc = (): void => {
    for (;;) {
      while (pos < source.length && /\s/.test(source[pos] ?? '')) pos += 1;
      if (source.startsWith('<?', pos)) {
        const end = source.indexOf('?>', pos);
        if (end < 0) fail('unterminated processing instruction');
        pos = end + 2;
      } else if (source.startsWith('<!--', pos)) {
        const end = source.indexOf('-->', pos);
        if (end < 0) fail('unterminated comment');
        pos = end + 3;
      } else if (source.startsWith('<!DOCTYPE', pos)) {
        const end = source.indexOf('>', pos);
        if (end < 0) fail('unterminated doctype');
        pos = end + 1;
      } else {
        return;
      }
    }
  };

  const readName = (): string => {
    const start = pos;
    while (pos < source.length && NAME_CHAR.test(source[pos] ?? '')) pos += 1;
    if (start === pos) fail('expected a name');
    return source.slice(start, pos);
  };

  const parseElement = (): XmlElement => {
    if (source[pos] !== '<') fail('expected <');
    pos += 1;
    const name = readName();
    const attrs: Record<string, string> = {};
    for (;;) {
      while (pos < source.length && /\s/.test(source[pos] ?? '')) pos += 1;
      if (source.startsWith('/>', pos)) {
        pos += 2;
        return { name, attrs, children: [] };
      }
      if (source[pos] === '>') {
        pos += 1;
        break;
      }
      const attrName = readName();
      while (pos < source.length && /\s/.test(source[pos] ?? '')) pos += 1;
      if (source[pos] !== '=') fail(`expected = after attribute ${attrName}`);
      pos += 1;
      while (pos < source.length && /\s/.test(source[pos] ?? '')) pos += 1;
      const quote = source[pos];
      if (quote !== '"' && quote !== "'") fail(`expected a quoted value for ${attrName}`);
      pos += 1;
      const end = source.indexOf(quote, pos);
      if (end < 0) fail(`unterminated value for ${attrName}`);
      attrs[attrName] = decodeEntities(source.slice(pos, end), `attribute ${attrName}`);
      pos = end + 1;
    }
    const children: XmlNode[] = [];
    for (;;) {
      if (pos >= source.length) fail(`unterminated element <${name}>`);
      if (source.startsWith('</', pos)) {
        pos += 2;
        const closing = readName();
        if (closing !== name) fail(`</${closing}> closes <${name}>`);
        while (pos < source.length && /\s/.test(source[pos] ?? '')) pos += 1;
        if (source[pos] !== '>') fail('expected > after closing tag');
        pos += 1;
        return { name, attrs, children };
      }
      if (source.startsWith('<!--', pos)) {
        const end = source.indexOf('-->', pos);
        if (end < 0) fail('unterminated comment');
        pos = end + 3;
      } else if (source[pos] === '<') {
        children.push(parseElement());
      } else {
        const end = source.indexOf('<', pos);
        const text = source.slice(pos, end < 0 ? source.length : end);
        if (text.trim() !== '') children.push(decodeEntities(text, 'text'));
        pos = end < 0 ? source.length : end;
      }
    }
  };

  skipMisc();
  const root = parseElement();
  skipMisc();
  if (pos !== source.length) fail('trailing content after the root element');
  return root;
}

/** True when a node is an element (not text). */
export function isElement(node: XmlNode): node is XmlElement {
  return typeof node !== 'string';
}

/** All elements named `name` below `element`, in document order. */
export function elementsNamed(
  element: XmlElement | readonly XmlNode[],
  name: string,
): XmlElement[] {
  const nodes: readonly XmlNode[] = Array.isArray(element)
    ? (element as readonly XmlNode[])
    : (element as XmlElement).children;
  const found: XmlElement[] = [];
  for (const node of nodes) {
    if (!isElement(node)) continue;
    if (node.name === name) found.push(node);
    found.push(...elementsNamed(node, name));
  }
  return found;
}

/** The direct child elements named `name`. */
export function childElements(element: XmlElement, name: string): XmlElement[] {
  return element.children.filter(
    (node): node is XmlElement => isElement(node) && node.name === name,
  );
}

/** The concatenated text of an element's text children, trimmed. */
export function textOf(element: XmlElement): string {
  return element.children
    .filter((node): node is string => typeof node === 'string')
    .join('')
    .trim();
}
