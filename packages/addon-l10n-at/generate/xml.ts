/**
 * Tiny XML reader for the two pinned Odoo data files (account_account_tag.xml
 * and account_tax_report_data.xml). It handles elements, attributes, text,
 * comments, processing instructions and CDATA; it is not a validating parser.
 */
export interface XmlElement {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly (XmlElement | string)[];
}

interface MutableElement {
  name: string;
  attrs: Record<string, string>;
  children: (MutableElement | string)[];
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decode(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, code: string) => {
    if (code.startsWith('#x')) return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
    if (code.startsWith('#')) return String.fromCodePoint(Number.parseInt(code.slice(1), 10));
    return ENTITIES[code] ?? match;
  });
}

export function parseXml(source: string): XmlElement {
  const root: MutableElement = { name: '#root', attrs: {}, children: [] };
  const stack: MutableElement[] = [root];
  const top = (): MutableElement => stack[stack.length - 1] as MutableElement;
  let i = 0;
  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt < 0) {
      top().children.push(decode(source.slice(i)));
      break;
    }
    if (lt > i) top().children.push(decode(source.slice(i, lt)));
    if (source.startsWith('<!--', lt)) {
      i = source.indexOf('-->', lt) + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      i = source.indexOf('?>', lt) + 2;
      continue;
    }
    if (source.startsWith('<![CDATA[', lt)) {
      const end = source.indexOf(']]>', lt);
      top().children.push(source.slice(lt + 9, end));
      i = end + 3;
      continue;
    }
    const gt = source.indexOf('>', lt);
    const raw = source.slice(lt + 1, gt);
    if (raw.startsWith('/')) {
      stack.pop();
    } else {
      const selfClosing = raw.endsWith('/');
      const body = selfClosing ? raw.slice(0, -1) : raw;
      const name = /^([^\s/>]+)/.exec(body)?.[1] ?? '';
      const attrs: Record<string, string> = {};
      const attrRe = /([^\s=]+)\s*=\s*"([^"]*)"/g;
      let match: RegExpExecArray | null;
      while ((match = attrRe.exec(body))) attrs[match[1] as string] = decode(match[2] as string);
      const el: MutableElement = { name, attrs, children: [] };
      top().children.push(el);
      if (!selfClosing) stack.push(el);
    }
    i = gt + 1;
  }
  return root;
}

export function childElements(el: XmlElement): XmlElement[] {
  return el.children.filter((c): c is XmlElement => typeof c !== 'string');
}

export function elementsNamed(el: XmlElement, name: string): XmlElement[] {
  return childElements(el).filter((c) => c.name === name);
}

export function textOf(el: XmlElement): string {
  return el.children
    .filter((c): c is string => typeof c === 'string')
    .join('')
    .trim();
}

export function descendantsNamed(el: XmlElement, name: string): XmlElement[] {
  const found: XmlElement[] = [];
  const visit = (node: XmlElement): void => {
    for (const child of childElements(node)) {
      if (child.name === name) found.push(child);
      visit(child);
    }
  };
  visit(el);
  return found;
}
