/**
 * Minimal XML element parser for the pinned l10n_eg data files.
 *
 * Only what the tax-report XML needs: elements, attributes, text, XML
 * declarations, comments and CDATA. It is a generator-time helper; nothing at
 * runtime reads Odoo XML.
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

export function parseXml(source: string): XmlNode {
  const document: MutableNode = { tag: '#document', attrs: {}, children: [], text: '' };
  const stack: MutableNode[] = [document];
  let index = 0;
  const top = (): MutableNode => {
    const node = stack[stack.length - 1];
    if (!node) throw new Error('invalid XML: unbalanced closing tag');
    return node;
  };
  while (index < source.length) {
    const lt = source.indexOf('<', index);
    if (lt === -1) {
      top().text += decodeEntities(source.slice(index));
      break;
    }
    if (lt > index) top().text += decodeEntities(source.slice(index, lt));
    if (source.startsWith('<?', lt)) {
      index = endAfter(source, '?>', lt);
      continue;
    }
    if (source.startsWith('<!--', lt)) {
      index = endAfter(source, '-->', lt);
      continue;
    }
    if (source.startsWith('<![CDATA[', lt)) {
      const end = source.indexOf(']]>', lt);
      if (end === -1) throw new Error('invalid XML: unterminated CDATA');
      top().text += source.slice(lt + 9, end);
      index = end + 3;
      continue;
    }
    const gt = source.indexOf('>', lt);
    if (gt === -1) throw new Error('invalid XML: unterminated tag');
    const raw = source.slice(lt + 1, gt).trim();
    if (raw.startsWith('/')) {
      if (stack.length <= 1) throw new Error('invalid XML: unexpected closing tag');
      stack.pop();
    } else {
      const selfClosing = raw.endsWith('/');
      const body = selfClosing ? raw.slice(0, -1).trim() : raw;
      const match = /^([\w:.-]+)([\s\S]*)$/.exec(body);
      if (!match) throw new Error('invalid XML tag: <' + raw + '>');
      const node: MutableNode = {
        tag: match[1] as string,
        attrs: parseAttrs(match[2] ?? ''),
        children: [],
        text: '',
      };
      top().children.push(node);
      if (!selfClosing) stack.push(node);
    }
    index = gt + 1;
  }
  if (stack.length !== 1) throw new Error('invalid XML: unclosed tag');
  const root = document.children[0];
  if (!root) throw new Error('invalid XML: no root element');
  return root;
}

export function childElements(node: XmlNode, tag: string): XmlNode[] {
  return node.children.filter((child) => child.tag === tag);
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const pattern = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null = pattern.exec(source);
  while (match) {
    attrs[match[1] as string] = decodeEntities((match[2] ?? match[3]) as string);
    match = pattern.exec(source);
  }
  return attrs;
}

function endAfter(source: string, marker: string, from: number): number {
  const at = source.indexOf(marker, from);
  if (at === -1) throw new Error('invalid XML: missing ' + marker);
  return at + marker.length;
}

function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&');
}
