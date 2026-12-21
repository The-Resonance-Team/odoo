// Minimal XML reader for Odoo data files, used by the one-off generators.
// It keeps elements, attributes and text; no namespaces or DTDs are needed.

export interface XmlElement {
  tag: string;
  attrs: Record<string, string>;
  children: (XmlElement | string)[];
}

function decodeEntities(text: string): string {
  return text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');
}

export function parseXml(text: string): XmlElement {
  const root: XmlElement = { tag: '#root', attrs: {}, children: [] };
  const stack: XmlElement[] = [root];
  const token =
    /<([a-zA-Z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*"[^"]*")*)\s*(\/?)>|<\/([a-zA-Z_][\w.:-]*)>|([^<]+)/g;
  for (const match of text.matchAll(token)) {
    if (match[5] !== undefined) {
      stack[stack.length - 1]?.children.push(decodeEntities(match[5]));
      continue;
    }
    if (match[4] !== undefined) {
      stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const attr of (match[2] ?? '').matchAll(/([\w.:-]+)\s*=\s*"([^"]*)"/g)) {
      attrs[attr[1] as string] = decodeEntities(attr[2] as string);
    }
    const element: XmlElement = { tag: match[1] as string, attrs, children: [] };
    stack[stack.length - 1]?.children.push(element);
    if (!match[3]) {
      stack.push(element);
    }
  }
  return root;
}

export function elements(node: XmlElement): XmlElement[] {
  return node.children.filter((child): child is XmlElement => typeof child !== 'string');
}

export function textOf(node: XmlElement): string {
  return node.children
    .filter((child): child is string => typeof child === 'string')
    .join('')
    .trim();
}

export function textOfOptional(node: XmlElement | undefined): string {
  return node ? textOf(node) : '';
}

export function fieldsOf(record: XmlElement): XmlElement[] {
  return elements(record).filter((child) => child.tag === 'field');
}

export function nestedRecords(field: XmlElement): XmlElement[] {
  return elements(field).filter((child) => child.tag === 'record');
}

export function fieldMap(record: XmlElement): Map<string, XmlElement> {
  return new Map(fieldsOf(record).map((field) => [field.attrs.name as string, field]));
}
