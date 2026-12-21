/**
 * Tiny XML reader for the NE template data. Odoo's data XML is a tree of
 * <record> elements nested inside <field> elements; this keeps that shape
 * (attributes, child elements and text) without an external dependency.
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

function decode(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return ENTITIES[entity] ?? whole;
  });
}

interface OpenElement {
  readonly name: string;
  readonly attrs: Record<string, string>;
  readonly children: (XmlElement | string)[];
}

export function parseXml(text: string): XmlElement {
  const clean = text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[^>]*>/g, '');
  const root: OpenElement = { name: '#document', attrs: {}, children: [] };
  const stack: OpenElement[] = [root];
  const tag = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w:-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
  let last = 0;
  for (let match = tag.exec(clean); match; match = tag.exec(clean)) {
    const [whole, closing, name, rawAttrs, selfClosing] = match;
    const between = clean.slice(last, match.index);
    if (between.trim()) stack[stack.length - 1]?.children.push(decode(between));
    last = match.index + whole.length;
    if (closing) {
      stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const attr of rawAttrs.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) {
      attrs[attr[1] as string] = decode(attr[2] as string);
    }
    const element = { name: name as string, attrs, children: [] as (XmlElement | string)[] };
    stack[stack.length - 1]?.children.push(element);
    if (!selfClosing) stack.push(element);
  }
  return root;
}

/** Direct child elements named `name`. */
export function childrenOf(element: XmlElement, name: string): readonly XmlElement[] {
  return element.children.filter(
    (child): child is XmlElement => typeof child !== 'string' && child.name === name,
  );
}

/**
 * Concatenated text of an element, untrimmed: Odoo's XML loader passes char
 * field text through verbatim (`_eval_xml`, odoo/tools/convert.py:150-163), and
 * one NE line name intentionally ends with a space.
 */
export function textOf(element: XmlElement): string {
  return element.children
    .map((child) => (typeof child === 'string' ? child : textOf(child)))
    .join('');
}
