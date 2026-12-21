// Minimal XML reader for the pinned Odoo data files: elements, attributes and
// text. It handles the subset those files use (declaration, comments, CDATA,
// quoted attribute values and the five predefined entities); it is not a
// general XML parser and is only used by the one-off generators.

export interface XmlElement {
  readonly tag: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly (XmlElement | string)[];
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      return String.fromCodePoint(parseInt(body.slice(2), 16));
    }
    if (body.startsWith('#')) return String.fromCodePoint(parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? whole;
  });
}

/** Parses a document whose single root element is returned. */
export function parseXml(text: string): XmlElement {
  const stack: {
    tag: string;
    attributes: Record<string, string>;
    children: (XmlElement | string)[];
  }[] = [];
  let root: XmlElement | null = null;
  let i = 0;
  const n = text.length;
  const append = (value: XmlElement | string): void => {
    const top = stack[stack.length - 1];
    if (top) top.children.push(value);
  };
  while (i < n) {
    if (text.startsWith('<!--', i)) {
      i = text.indexOf('-->', i) + 3;
      continue;
    }
    if (text.startsWith('<?', i)) {
      i = text.indexOf('?>', i) + 2;
      continue;
    }
    if (text.startsWith('<![CDATA[', i)) {
      const end = text.indexOf(']]>', i);
      append(text.slice(i + 9, end));
      i = end + 3;
      continue;
    }
    if (text.startsWith('<!', i)) {
      i = text.indexOf('>', i) + 1;
      continue;
    }
    if (text[i] === '<') {
      const close = text.indexOf('>', i);
      const raw = text.slice(i + 1, close);
      i = close + 1;
      if (raw.startsWith('/')) {
        stack.pop();
        continue;
      }
      const selfClosing = raw.endsWith('/');
      const body = selfClosing ? raw.slice(0, -1) : raw;
      const nameMatch = /^([^\s/]+)/.exec(body);
      if (!nameMatch) throw new Error(`malformed tag at ${i}: <${raw}>`);
      const tag = nameMatch[1] as string;
      const attributes: Record<string, string> = {};
      const attrRe = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
      let match: RegExpExecArray | null;
      while ((match = attrRe.exec(body.slice(nameMatch[0].length))) !== null) {
        attributes[match[1] as string] = decodeEntities((match[3] ?? match[4] ?? '') as string);
      }
      const element = { tag, attributes, children: [] as (XmlElement | string)[] };
      append(element);
      if (stack.length === 0) root = element;
      if (!selfClosing) stack.push(element);
      continue;
    }
    const next = text.indexOf('<', i);
    const end = next === -1 ? n : next;
    append(decodeEntities(text.slice(i, end)));
    i = end;
  }
  if (!root) throw new Error('no root element');
  return root;
}

/** Direct child elements, optionally only those with the given tag. */
export function childElements(node: XmlElement, tag?: string): XmlElement[] {
  return node.children.filter(
    (child): child is XmlElement =>
      typeof child !== 'string' && (tag === undefined || child.tag === tag),
  );
}

/** Descendant elements in document order, optionally only those with the given tag. */
export function descendantElements(node: XmlElement, tag?: string): XmlElement[] {
  const found: XmlElement[] = [];
  for (const child of childElements(node)) {
    if (tag === undefined || child.tag === tag) found.push(child);
    found.push(...descendantElements(child, tag));
  }
  return found;
}

/** The element's text content (text children only, verbatim). */
export function textContent(node: XmlElement): string {
  return node.children.filter((child): child is string => typeof child === 'string').join('');
}
