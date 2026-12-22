/**
 * Minimal XML element tree for the Odoo data files this generator reads.
 *
 * The l10n_gw report file holds only elements, attributes and plain text (no
 * CDATA, comments or namespaces), so a tag scanner is enough; it is not a
 * general XML parser.
 */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: (XmlElement | string)[];
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decode(text: string): string {
  return text.replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ENTITIES[name] ?? '');
}

export function parseXml(text: string): XmlElement {
  const src = text.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const root: XmlElement = { tag: '#root', attrs: {}, children: [] };
  const stack: XmlElement[] = [root];
  const tagRe =
    /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[A-Za-z_][\w.:@-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  let last = 0;
  for (let match = tagRe.exec(src); match; match = tagRe.exec(src)) {
    const between = decode(src.slice(last, match.index)).trim();
    if (between) (stack[stack.length - 1] as XmlElement).children.push(between);
    last = tagRe.lastIndex;
    const [, closing, tag, attrsText, selfClosing] = match;
    if (closing) {
      if (stack.length <= 1) throw new Error(`unbalanced closing tag </${tag}>`);
      stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    const attrRe = /([A-Za-z_][\w.:@-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    for (let attr = attrRe.exec(attrsText ?? ''); attr; attr = attrRe.exec(attrsText ?? '')) {
      attrs[attr[1] as string] = decode(attr[2] ?? attr[3] ?? '');
    }
    const element: XmlElement = { tag, attrs, children: [] };
    (stack[stack.length - 1] as XmlElement).children.push(element);
    if (!selfClosing) stack.push(element);
  }
  const tail = decode(src.slice(last)).trim();
  if (tail) (stack[stack.length - 1] as XmlElement).children.push(tail);
  if (stack.length !== 1) throw new Error('unbalanced XML document');
  return root;
}

export function childElements(element: XmlElement, tag?: string): XmlElement[] {
  return element.children.filter(
    (child): child is XmlElement =>
      typeof child !== 'string' && (tag === undefined || child.tag === tag),
  );
}

export function textOf(element: XmlElement): string {
  return element.children
    .filter((child): child is string => typeof child === 'string')
    .join('')
    .trim();
}
