/**
 * Tiny XML element tree for the pinned Odoo data files.
 *
 * The data files are machine-generated and regular: elements, attributes with
 * double-quoted values, text and the five predefined entities (plus numeric
 * character references). This parser handles exactly that subset; it is not a
 * general XML parser and rejects nothing, it simply ignores markup it does not
 * understand.
 */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: XmlElement[];
  text: string;
}

interface MutableElement {
  tag: string;
  attrs: Record<string, string>;
  children: MutableElement[];
  text: string;
}

const TOKEN_REGEX = /<(\/?)([A-Za-z_][\w.:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>|([^<]+)/g;
const ATTR_REGEX = /([\w.:@-]+)\s*=\s*"([^"]*)"/g;

function decodeEntities(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (match, entity: string) => {
    if (entity === 'amp') return '&';
    if (entity === 'lt') return '<';
    if (entity === 'gt') return '>';
    if (entity === 'quot') return '"';
    if (entity === 'apos') return "'";
    if (entity.startsWith('#x')) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
  });
}

/** Parse one XML document into its root element (a synthetic '#root' wrapper). */
export function parseXml(text: string): XmlElement {
  const root: MutableElement = { tag: '#root', attrs: {}, children: [], text: '' };
  const stack: MutableElement[] = [root];
  for (const match of text.matchAll(TOKEN_REGEX)) {
    const [, close, tag, attrText, selfClose, textChunk] = match;
    if (textChunk !== undefined) {
      stack[stack.length - 1].text += decodeEntities(textChunk);
      continue;
    }
    if (close) {
      stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const attr of (attrText ?? '').matchAll(ATTR_REGEX)) {
      attrs[attr[1]] = decodeEntities(attr[2]);
    }
    const element: MutableElement = { tag: tag ?? '', attrs, children: [], text: '' };
    stack[stack.length - 1].children.push(element);
    if (!selfClose) stack.push(element);
  }
  return root;
}

/** Child elements with the given tag, in document order. */
export function childrenOf(element: XmlElement, tag: string): XmlElement[] {
  return element.children.filter((child) => child.tag === tag);
}
