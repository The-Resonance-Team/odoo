/**
 * Minimal XML reader for Odoo data files: elements, attributes and text.
 * Comments and processing instructions are dropped; attribute values must be
 * double-quoted (they are in Odoo data files).
 */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  readonly text: string;
}

interface MutableElement {
  tag: string;
  attrs: Record<string, string>;
  children: MutableElement[];
  text: string;
}

function parseAttributes(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const pattern = /([\w.:-]+)\s*=\s*"([^"]*)"/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    attrs[match[1] as string] = match[2] as string;
  }
  return attrs;
}

export function parseXml(source: string): XmlElement {
  const cleaned = source.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, '');
  const tagPattern = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[^<>]*?)?)(\/?)>/g;
  const stack: MutableElement[] = [];
  let root: MutableElement | null = null;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = tagPattern.exec(cleaned)) !== null) {
    const textBefore = cleaned.slice(cursor, match.index);
    if (stack.length > 0) {
      (stack[stack.length - 1] as MutableElement).text += textBefore;
    }
    cursor = tagPattern.lastIndex;
    const closing = match[1] === '/';
    const tag = match[2] as string;
    const selfClosing = match[4] === '/';
    if (closing) {
      if (stack.length === 0) throw new Error(`unbalanced closing tag </${tag}>`);
      stack.pop();
      continue;
    }
    const element: MutableElement = {
      tag,
      attrs: parseAttributes(match[3] ?? ''),
      children: [],
      text: '',
    };
    const parent = stack[stack.length - 1];
    if (parent) parent.children.push(element);
    else if (root === null) root = element;
    else throw new Error('multiple root elements');
    if (!selfClosing) stack.push(element);
  }
  const unclosed = stack[stack.length - 1];
  if (unclosed) throw new Error(`unclosed tag <${unclosed.tag}>`);
  if (root === null) throw new Error('no root element');
  return root;
}

export function childrenNamed(element: XmlElement, tag: string): readonly XmlElement[] {
  return element.children.filter((child) => child.tag === tag);
}

export function firstChildNamed(element: XmlElement, tag: string): XmlElement | undefined {
  return element.children.find((child) => child.tag === tag);
}

/** Whitespace-normalized text content, e.g. a <field> value. */
export function textOf(element: XmlElement): string {
  return element.text.trim();
}
