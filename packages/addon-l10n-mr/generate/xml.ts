/**
 * Minimal XML reader for the pinned Odoo data files: elements, attributes and
 * text, with the five predefined entities. No DTD, namespaces or comments are
 * modelled (the pinned files use none of them inside data records).
 */
export interface XmlElement {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: XmlNode[];
}

export type XmlNode = XmlElement | string;

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ENTITIES[name] ?? '');
}

export function parseXml(source: string): XmlElement {
  const document: XmlElement = { name: '#document', attrs: {}, children: [] };
  const stack: XmlElement[] = [document];
  const tag = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
  let last = 0;
  let match: RegExpExecArray | null;
  const pushText = (chunk: string): void => {
    const text = decodeEntities(chunk);
    if (text.trim() !== '') stack[stack.length - 1]?.children.push(text);
  };
  while ((match = tag.exec(source))) {
    pushText(source.slice(last, match.index));
    last = tag.lastIndex;
    const [, closing, name, attrText, selfClosing] = match;
    if (closing) {
      const open = stack.pop();
      if (!open || open.name !== name) throw new Error(`mismatched </${name}>`);
      continue;
    }
    const attrs: Record<string, string> = {};
    const attr = /([\w.:-]+)\s*=\s*"([^"]*)"/g;
    let found: RegExpExecArray | null;
    while ((found = attr.exec(attrText ?? ''))) {
      attrs[found[1] as string] = decodeEntities(found[2] as string);
    }
    const element: XmlElement = { name: name as string, attrs, children: [] };
    stack[stack.length - 1]?.children.push(element);
    if (!selfClosing) stack.push(element);
  }
  pushText(source.slice(last));
  if (stack.length !== 1) throw new Error('unclosed element in XML');
  return document;
}

/** Element children only. */
export function elements(node: XmlElement): XmlElement[] {
  return node.children.filter((child): child is XmlElement => typeof child !== 'string');
}

/** Concatenated direct text children, trimmed. */
export function textOf(node: XmlElement): string {
  return node.children
    .filter((child): child is string => typeof child === 'string')
    .join('')
    .trim();
}
