/**
 * Minimal XML element parser for the pinned Odoo data files (no namespaces,
 * entities or CDATA in them). Generators only: the package itself ships the
 * generated JSON, not this parser.
 */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  readonly text: string;
}

const TOKEN = /<\/?[^>]+>|[^<]+/g;

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([\w:-]+)\s*=\s*"([^"]*)"/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    attrs[match[1] as string] = match[2] as string;
  }
  return attrs;
}

/** Parses one document and returns its root element. */
export function parseXml(source: string): XmlElement {
  const tokens = source.match(TOKEN) ?? [];
  const stack: {
    tag: string;
    attrs: Record<string, string>;
    children: XmlElement[];
    text: string;
  }[] = [];
  let root: XmlElement | null = null;
  for (const token of tokens) {
    if (token.startsWith('<?') || token.startsWith('<!')) continue;
    if (token.startsWith('</')) {
      const closed = stack.pop();
      if (!closed) throw new Error(`unbalanced closing tag ${token}`);
      const element: XmlElement = {
        tag: closed.tag,
        attrs: closed.attrs,
        children: closed.children,
        text: closed.text,
      };
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(element);
      else root = element;
      continue;
    }
    if (token.startsWith('<')) {
      const selfClosing = token.endsWith('/>');
      const body = token.slice(1, selfClosing ? -2 : -1).trim();
      const space = body.search(/\s/);
      const tag = space === -1 ? body : body.slice(0, space);
      const attrs = space === -1 ? {} : parseAttrs(body.slice(space));
      const node = { tag, attrs, children: [] as XmlElement[], text: '' };
      if (selfClosing) {
        const parent = stack[stack.length - 1];
        const element: XmlElement = { tag, attrs, children: [], text: '' };
        if (parent) parent.children.push(element);
        else root = element;
      } else {
        stack.push(node);
      }
      continue;
    }
    const parent = stack[stack.length - 1];
    if (parent) parent.text += token;
  }
  if (stack.length > 0) throw new Error('unclosed XML element');
  if (!root) throw new Error('empty XML document');
  return root;
}

/** Depth-first search for every element with the given tag. */
export function findAll(element: XmlElement, tag: string): XmlElement[] {
  const found: XmlElement[] = [];
  if (element.tag === tag) found.push(element);
  for (const nested of element.children) found.push(...findAll(nested, tag));
  return found;
}

export function child(element: XmlElement, tag: string): XmlElement | undefined {
  return element.children.find((c) => c.tag === tag);
}

/** The value of a <field name="..."> child: text, or null when absent. */
export function fieldText(element: XmlElement, name: string): string | null {
  for (const f of element.children) {
    if (f.tag === 'field' && f.attrs['name'] === name) return f.text.trim();
  }
  return null;
}
