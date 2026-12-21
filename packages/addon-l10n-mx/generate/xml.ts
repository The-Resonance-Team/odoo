/**
 * Minimal XML reader for the pinned Odoo data files: elements, attributes and
 * text. No namespaces, DTDs, entities beyond the five predefined ones, or
 * mixed-content preservation beyond concatenated text.
 */
export interface XmlElement {
  readonly tag: string;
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
  return text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ENTITIES[name] ?? _);
}

const TOKEN =
  /<([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+="[^"]*")*)\s*(\/?)>|<\/([A-Za-z_][\w.:-]*)>|([^<]+)/g;
const ATTRIBUTE = /([\w.:-]+)="([^"]*)"/g;

export function parseXml(source: string): XmlElement {
  const text = source.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const root: { tag: string; attrs: Record<string, string>; children: (XmlElement | string)[] } = {
    tag: '#document',
    attrs: {},
    children: [],
  };
  const stack = [root];
  for (const match of text.matchAll(TOKEN)) {
    const [, openTag, attrText, selfClosing, closeTag, rawText] = match;
    const parent = stack[stack.length - 1] as (typeof stack)[number];
    if (openTag) {
      const attrs: Record<string, string> = {};
      for (const attr of (attrText ?? '').matchAll(ATTRIBUTE)) {
        attrs[attr[1] as string] = decode(attr[2] as string);
      }
      const element = { tag: openTag, attrs, children: [] as (XmlElement | string)[] };
      parent.children.push(element);
      if (!selfClosing) stack.push(element);
    } else if (closeTag) {
      if (stack.length <= 1 || parent.tag !== closeTag) {
        throw new Error(`unbalanced XML: </${closeTag}> closes <${parent.tag}>`);
      }
      stack.pop();
    } else if (rawText && rawText.trim() !== '') {
      parent.children.push(decode(rawText));
    }
  }
  if (stack.length !== 1) throw new Error(`unclosed XML element: <${stack.at(-1)?.tag}>`);
  return root as XmlElement;
}

export function elementChildren(node: XmlElement, tag: string): XmlElement[] {
  return node.children.filter(
    (child): child is XmlElement => typeof child !== 'string' && child.tag === tag,
  );
}

export function textOf(node: XmlElement): string {
  return node.children
    .filter((child): child is string => typeof child === 'string')
    .join('')
    .trim();
}

/** Every descendant element with the given tag, in document order. */
export function descendants(node: XmlElement, tag: string): XmlElement[] {
  const found: XmlElement[] = [];
  for (const child of node.children) {
    if (typeof child === 'string') continue;
    if (child.tag === tag) found.push(child);
    found.push(...descendants(child, tag));
  }
  return found;
}
