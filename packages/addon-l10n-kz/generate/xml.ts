/**
 * Minimal XML reader for the Odoo data file of this addon.
 *
 * Only the shapes used by l10n_kz/data/tax_report.xml are supported: elements,
 * attributes, text content, no namespaces, comments or CDATA. It exists so the
 * generator reads the pinned Odoo file instead of a hand-copied transcription.
 */
export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: XmlNode[];
  text: string;
}

const TAG = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[A-Za-z_][\w.:-]*="[^"]*")*)\s*(\/?)>/g;
const ATTR = /([A-Za-z_][\w.:-]*)="([^"]*)"/g;

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&');
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of source.matchAll(ATTR)) {
    attrs[match[1] as string] = match[2] as string;
  }
  return attrs;
}

/** Parses a document into a synthetic #root node holding the top element. */
export function parseXml(source: string): XmlNode {
  const root: XmlNode = { tag: '#root', attrs: {}, children: [], text: '' };
  const stack: XmlNode[] = [root];
  let last = 0;
  for (const match of source.matchAll(TAG)) {
    const index = match.index ?? 0;
    const between = source.slice(last, index);
    if (between.trim()) {
      const current = stack[stack.length - 1] as XmlNode;
      current.text += decodeEntities(between);
    }
    last = index + match[0].length;
    const [, closing, tag, attrsText, selfClosing] = match as unknown as [
      string,
      string,
      string,
      string,
      string,
    ];
    if (closing) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const node: XmlNode = { tag, attrs: parseAttrs(attrsText), children: [], text: '' };
    (stack[stack.length - 1] as XmlNode).children.push(node);
    if (!selfClosing) stack.push(node);
  }
  return root;
}
