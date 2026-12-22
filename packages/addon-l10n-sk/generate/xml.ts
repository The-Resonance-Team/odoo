/**
 * Minimal XML reader for the one-off report generators.
 *
 * Only what the pinned Odoo report data uses: elements, attributes, text,
 * comments and the five predefined entities. It is deliberately not a
 * general XML parser (no CDATA, DTD, processing instructions beyond the
 * declaration, or namespaces).
 */

export interface XmlElement {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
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
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, entity: string) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return ENTITIES[entity] ?? whole;
  });
}

const TAG = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w:.-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
const ATTR = /([\w:.-]+)\s*=\s*"([^"]*)"/g;

/** Parse one document and return its root element. Throws on unbalanced tags. */
export function parseXml(source: string): XmlElement {
  const text = source.replace(/<\?xml[^>]*\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const roots: XmlElement[] = [];
  const stack: {
    name: string;
    attrs: Record<string, string>;
    children: (XmlElement | string)[];
  }[] = [];
  let cursor = 0;
  const append = (node: XmlElement | string): void => {
    const parent = stack[stack.length - 1];
    if (parent) parent.children.push(node);
    else if (typeof node !== 'string') roots.push(node);
  };
  for (const match of text.matchAll(TAG)) {
    const [whole, closing, name, attrText, selfClosing] = match;
    const between = text.slice(cursor, match.index);
    if (between.trim() && stack.length > 0) {
      stack[stack.length - 1]?.children.push(decodeEntities(between));
    }
    cursor = (match.index ?? 0) + whole.length;
    if (!name) continue;
    if (closing) {
      const open = stack.pop();
      if (!open || open.name !== name) throw new Error(`unbalanced </${name}>`);
      append({ name: open.name, attrs: open.attrs, children: open.children });
    } else {
      const attrs: Record<string, string> = {};
      for (const attr of (attrText ?? '').matchAll(ATTR)) {
        attrs[attr[1] as string] = decodeEntities(attr[2] ?? '');
      }
      const element = { name, attrs, children: [] as (XmlElement | string)[] };
      if (selfClosing) {
        append({ name, attrs, children: [] });
      } else {
        stack.push(element);
      }
    }
  }
  if (stack.length > 0) throw new Error(`unclosed <${stack[stack.length - 1]?.name}>`);
  const root = roots[0];
  if (!root) throw new Error('no root element');
  return root;
}

/** Direct element children with the given name. */
export function childElements(element: XmlElement, name: string): XmlElement[] {
  return element.children.filter(
    (child): child is XmlElement => typeof child !== 'string' && child.name === name,
  );
}

/** Concatenated text of an element, trimmed. */
export function textOf(element: XmlElement): string {
  return element.children
    .filter((child): child is string => typeof child === 'string')
    .join('')
    .trim();
}
