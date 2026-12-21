/**
 * Minimal XML tree reader for Odoo data files.
 *
 * The report files use only elements, attributes and text (no namespaces,
 * comments, CDATA or processing instructions beyond the declaration), so a
 * tag scanner is enough. Text keeps its exact whitespace: report formulas are
 * stored verbatim.
 */
export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: XmlNode[];
  text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(?:amp|lt|gt|quot|apos);/g, (match) => ENTITIES[match] ?? match);
}

export function parseXml(source: string): XmlNode {
  const root: XmlNode = { tag: '#document', attrs: {}, children: [], text: '' };
  const stack: XmlNode[] = [root];
  const tagRe = /<[^>]+>/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(source))) {
    const between = source.slice(last, match.index);
    if (between) stack[stack.length - 1].text += decodeEntities(between);
    last = tagRe.lastIndex;
    const raw = match[0];
    if (raw.startsWith('<?') || raw.startsWith('<!')) continue;
    const closing = raw.startsWith('</');
    const selfClosing = raw.endsWith('/>');
    const inner = raw.slice(closing ? 2 : 1, raw.length - (selfClosing ? 2 : 1)).trim();
    const space = inner.search(/\s/);
    const tag = space === -1 ? inner : inner.slice(0, space);
    if (closing) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    if (space !== -1) {
      for (const attr of inner.slice(space).matchAll(/([\w:.-]+)="([^"]*)"/g)) {
        attrs[attr[1] as string] = decodeEntities(attr[2] as string);
      }
    }
    const node: XmlNode = { tag, attrs, children: [], text: '' };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }
  return root;
}

export function childrenNamed(node: XmlNode, tag: string): readonly XmlNode[] {
  return node.children.filter((child) => child.tag === tag);
}

/** The first `<field name="...">` child of a record, if any. */
export function fieldNode(node: XmlNode, name: string): XmlNode | undefined {
  return node.children.find((child) => child.tag === 'field' && child.attrs['name'] === name);
}

/** Trimmed text of a field, or null when the field is absent/empty. */
export function fieldText(node: XmlNode, name: string): string | null {
  const field = fieldNode(node, name);
  if (!field) return null;
  const text = field.text.trim();
  return text === '' ? null : text;
}

/** Nested `<record>` elements of a one2many field, in document order. */
export function fieldRecords(node: XmlNode, name: string): readonly XmlNode[] {
  const field = fieldNode(node, name);
  return field ? childrenNamed(field, 'record') : [];
}
