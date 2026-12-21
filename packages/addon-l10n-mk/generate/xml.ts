/**
 * Minimal XML tree reader for the Odoo data files (records, fields and text).
 * The MK data files are machine-generated: no CDATA, comments or namespaces.
 */
export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
  readonly text: string;
}

interface MutableNode {
  tag: string;
  attrs: Record<string, string>;
  children: MutableNode[];
  text: string;
}

const TAG = /<(\/?)([A-Za-z_][\w.:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
const ATTR = /([\w:.-]+)\s*=\s*"([^"]*)"/g;

function decodeEntities(text: string): string {
  return text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');
}

export function parseXml(source: string): XmlNode {
  const root: MutableNode = { tag: '#document', attrs: {}, children: [], text: '' };
  const stack: MutableNode[] = [root];
  let last = 0;
  for (const match of source.matchAll(TAG)) {
    const between = source.slice(last, match.index).trim();
    if (between) {
      const current = stack[stack.length - 1] as MutableNode;
      current.text += decodeEntities(between);
    }
    last = (match.index ?? 0) + match[0].length;
    const [, closing, tag, rawAttrs, selfClosing] = match;
    if (closing) {
      stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const attr of (rawAttrs as string).matchAll(ATTR)) {
      attrs[attr[1] as string] = attr[2] as string;
    }
    const node: MutableNode = { tag: tag as string, attrs, children: [], text: '' };
    (stack[stack.length - 1] as MutableNode).children.push(node);
    if (!selfClosing) stack.push(node);
  }
  return root;
}
