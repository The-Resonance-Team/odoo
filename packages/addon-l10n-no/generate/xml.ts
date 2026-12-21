/**
 * Tiny XML reader for Odoo's data files.
 *
 * The generator only needs elements, attributes and text; this keeps the
 * one-off tool dependency-free. It is not a general XML parser: comments and
 * processing instructions are skipped, and whitespace-only text is dropped.
 */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly (XmlElement | string)[];
}

interface MutableElement {
  tag: string;
  attrs: Record<string, string>;
  children: (MutableElement | string)[];
}

const TOKEN =
  /<\?[^>]*\?>|<!--[\s\S]*?-->|<\/([\w.:-]+)\s*>|<([\w.:-]+)((?:\s+[\w.:-]+="[^"]*")*)\s*(\/?)>|([^<]+)/g;

export function parseXml(text: string): XmlElement {
  const root: MutableElement = { tag: '#root', attrs: {}, children: [] };
  const stack: MutableElement[] = [root];
  for (const match of text.matchAll(TOKEN)) {
    const [, closeTag, openTag, attrText, selfClosing, textNode] = match;
    const current = stack[stack.length - 1] as MutableElement;
    if (closeTag) {
      if (current.tag !== closeTag) {
        throw new Error(`mismatched XML close tag: expected </${current.tag}>, got </${closeTag}>`);
      }
      stack.pop();
    } else if (openTag) {
      const attrs: Record<string, string> = {};
      for (const attr of (attrText ?? '').matchAll(/([\w.:-]+)="([^"]*)"/g)) {
        attrs[attr[1] as string] = attr[2] as string;
      }
      const element: MutableElement = { tag: openTag, attrs, children: [] };
      current.children.push(element);
      if (!selfClosing) stack.push(element);
    } else if (textNode !== undefined) {
      const value = textNode.trim();
      if (value) current.children.push(value);
    }
  }
  if (stack.length !== 1) {
    throw new Error(`unclosed XML element <${(stack[stack.length - 1] as MutableElement).tag}>`);
  }
  return root;
}

/** All child elements with the given tag. */
export function childrenNamed(element: XmlElement, tag: string): XmlElement[] {
  return element.children.filter(
    (child): child is XmlElement => typeof child !== 'string' && child.tag === tag,
  );
}

/** The trimmed text of an element, or null when it has element children or no text. */
export function textOf(element: XmlElement): string | null {
  const text = element.children
    .filter((child): child is string => typeof child === 'string')
    .join('');
  return text ? text : null;
}
