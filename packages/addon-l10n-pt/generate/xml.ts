/** Minimal element-tree XML parser for the pinned Odoo data files (no namespaces, no mixed content). */
export interface XmlElement {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: (XmlElement | string)[];
}

const decode = (text: string): string =>
  text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of source.matchAll(/([\w.:-]+)="([^"]*)"/g)) {
    attrs[match[1] as string] = decode(match[2] as string);
  }
  return attrs;
}

export function parseXml(source: string): XmlElement {
  const text = source.replaceAll(/<!--[\s\S]*?-->/g, '');
  const root: XmlElement = { name: '#root', attrs: {}, children: [] };
  const stack: XmlElement[] = [root];
  const token = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+="[^"]*")*)\s*(\/?)>/g;
  let last = 0;
  for (const match of text.matchAll(token)) {
    const between = text.slice(last, match.index);
    if (between.trim() !== '') {
      (stack[stack.length - 1] as XmlElement).children.push(decode(between.trim()));
    }
    last = (match.index ?? 0) + match[0].length;
    const closing = match[1] === '/';
    const name = match[2] as string;
    if (closing) {
      const open = stack.pop();
      if (!open || open.name !== name) throw new Error(`mismatched closing tag </${name}>`);
      continue;
    }
    const element: XmlElement = { name, attrs: parseAttrs(match[3] ?? ''), children: [] };
    (stack[stack.length - 1] as XmlElement).children.push(element);
    if (match[4] !== '/') stack.push(element);
  }
  if (stack.length !== 1) throw new Error('unclosed XML element');
  return root;
}

export function elementsOf(element: XmlElement, name?: string): XmlElement[] {
  return element.children.filter(
    (child): child is XmlElement =>
      typeof child !== 'string' && (name === undefined || child.name === name),
  );
}

export function textOf(element: XmlElement): string {
  return element.children
    .map((child) => (typeof child === 'string' ? child : textOf(child)))
    .join('')
    .trim();
}
