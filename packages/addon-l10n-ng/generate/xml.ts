/**
 * Minimal XML reader for the pinned l10n_ng data files (generate-time only).
 * It understands elements, attributes, text and comments; enough for the
 * Odoo data XML, which has no namespaces, CDATA or processing instructions
 * beyond the declaration.
 */

export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly (XmlNode | string)[];
}

const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[\s\S]*?>|<\/[^>]+>|<[^>]+>|[^<]+/g;
const ATTR = /([A-Za-z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

function decode(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#([0-9]+);/g, (_m, dec: string) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

interface MutableNode {
  tag: string;
  attrs: Record<string, string>;
  children: (MutableNode | string)[];
}

export function parseXml(source: string): XmlNode {
  const document: MutableNode = { tag: '#document', attrs: {}, children: [] };
  const stack: MutableNode[] = [document];
  for (const token of source.match(TOKEN) ?? []) {
    const top = stack[stack.length - 1];
    if (!top) throw new Error('unbalanced XML');
    if (token.startsWith('<!--') || token.startsWith('<?') || token.startsWith('<!DOCTYPE')) {
      continue;
    }
    if (token.startsWith('</')) {
      const closing = token.slice(2).trim().replace(/>$/, '');
      if (stack.length === 1 || top.tag !== closing) {
        throw new Error(`unexpected closing tag </${closing}>`);
      }
      stack.pop();
      continue;
    }
    if (token.startsWith('<')) {
      const selfClosing = token.endsWith('/>');
      const inner = token.slice(1, selfClosing ? -2 : -1).trim();
      const space = inner.search(/\s/);
      const tag = space === -1 ? inner : inner.slice(0, space);
      const attrs: Record<string, string> = {};
      if (space !== -1) {
        for (const match of inner.slice(space).matchAll(ATTR)) {
          attrs[match[1] as string] = decode(match[2] ?? match[3] ?? '');
        }
      }
      const node: MutableNode = { tag, attrs, children: [] };
      top.children.push(node);
      if (!selfClosing) stack.push(node);
      continue;
    }
    top.children.push(decode(token));
  }
  if (stack.length !== 1) throw new Error('unclosed XML element');
  return document;
}

/** Concatenated text of a node's direct string children. */
export function textOf(node: XmlNode): string {
  return node.children.filter((child): child is string => typeof child === 'string').join('');
}

/** Child elements with the given tag. */
export function childrenOf(node: XmlNode, tag: string): readonly XmlNode[] {
  return node.children.filter(
    (child): child is XmlNode => typeof child !== 'string' && child.tag === tag,
  );
}
