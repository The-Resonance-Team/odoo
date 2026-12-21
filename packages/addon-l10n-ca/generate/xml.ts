/**
 * Minimal XML tree reader for the Odoo data files.
 *
 * The Odoo data files are well-formed XML with no namespaces, CDATA sections or
 * DTDs, so a small tokenizer is enough and keeps the package dependency-free.
 * Comments, the XML declaration and DOCTYPE are skipped; text and attribute
 * entities are decoded. Text nodes are trimmed and empty ones dropped.
 */
import { decodeXmlEntities } from './values';

export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly (XmlElement | string)[];
}

const TOKEN = /<(\/?)([\w:.@-]+)((?:\s+[\w:.@-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([\w:.@-]+)\s*=\s*"([^"]*)"/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    attrs[match[1] as string] = decodeXmlEntities(match[2] as string);
  }
  return attrs;
}

export function parseXml(source: string): XmlElement {
  const text = source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[^>]*>/g, '');
  const root: XmlElement = { tag: '#root', attrs: {}, children: [] };
  const stack: { tag: string; attrs: Record<string, string>; children: (XmlElement | string)[] }[] =
    [{ tag: root.tag, attrs: root.attrs, children: [] }];
  TOKEN.lastIndex = 0;
  let last = 0;
  let match: RegExpExecArray | null;
  const pushText = (raw: string): void => {
    const value = decodeXmlEntities(raw).trim();
    if (value !== '') stack[stack.length - 1]?.children.push(value);
  };
  while ((match = TOKEN.exec(text)) !== null) {
    pushText(text.slice(last, match.index));
    last = TOKEN.lastIndex;
    const closing = match[1] === '/';
    const tag = match[2] as string;
    if (closing) {
      const frame = stack.pop();
      if (!frame || frame.tag !== tag) throw new Error(`mismatched XML close tag </${tag}>`);
      stack[stack.length - 1]?.children.push({ tag, attrs: frame.attrs, children: frame.children });
      continue;
    }
    const element = {
      tag,
      attrs: parseAttrs(match[3] ?? ''),
      children: [] as (XmlElement | string)[],
    };
    if (match[4] === '/') {
      stack[stack.length - 1]?.children.push({ tag, attrs: element.attrs, children: [] });
    } else {
      stack.push(element);
    }
  }
  pushText(text.slice(last));
  const top = stack[0]?.children ?? [];
  const first = top.find((child): child is XmlElement => typeof child !== 'string');
  if (!first) throw new Error('empty XML document');
  return first;
}

/** Direct child elements with the given tag. */
export function childrenOf(element: XmlElement, tag: string): XmlElement[] {
  return element.children.filter(
    (child): child is XmlElement => typeof child !== 'string' && child.tag === tag,
  );
}

/** Text content of an element (its string children joined). */
export function textOf(element: XmlElement): string {
  return element.children.filter((child): child is string => typeof child === 'string').join('');
}

/** Every `<record>` in document (pre-)order, including records nested in fields. */
export function recordsOf(element: XmlElement): XmlElement[] {
  const out: XmlElement[] = [];
  const visit = (node: XmlElement): void => {
    if (node.tag === 'record') out.push(node);
    for (const child of node.children) {
      if (typeof child !== 'string') visit(child);
    }
  };
  visit(element);
  return out;
}
