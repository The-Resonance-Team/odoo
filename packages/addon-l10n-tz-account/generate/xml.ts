/**
 * Minimal XML reader for the pinned Odoo data files: elements, attributes,
 * text, comments, CDATA and processing instructions. Text is kept verbatim
 * (indentation and newlines included), because account.report formulas are
 * stored exactly as written in the XML.
 */
export interface XmlElement {
  readonly name: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly (XmlElement | string)[];
}

const ENTITY = /&(?:#(\d+)|#x([0-9a-fA-F]+)|(amp|lt|gt|quot|apos));/g;

function decodeEntities(value: string): string {
  return value.replace(
    ENTITY,
    (match, dec: string | undefined, hex: string | undefined, name: string | undefined) => {
      if (dec !== undefined) return String.fromCodePoint(Number(dec));
      if (hex !== undefined) return String.fromCodePoint(parseInt(hex, 16));
      switch (name) {
        case 'amp':
          return '&';
        case 'lt':
          return '<';
        case 'gt':
          return '>';
        case 'quot':
          return '"';
        case 'apos':
          return "'";
        default:
          return match;
      }
    },
  );
}

export function parseXml(text: string): XmlElement {
  let i = 0;
  const n = text.length;
  const at = (offset: number): string => text[offset] ?? '';
  const fail = (message: string): never => {
    throw new Error(`xml: ${message} at offset ${i}`);
  };
  const skipWhitespace = (): void => {
    while (/\s/.test(at(i))) i += 1;
  };

  const parseElement = (): XmlElement => {
    if (at(i) !== '<') fail('expected <');
    i += 1;
    const nameMatch = /^[A-Za-z_][\w.:-]*/.exec(text.slice(i));
    const name = nameMatch ? nameMatch[0] : fail('expected element name');
    i += name.length;
    const attributes: Record<string, string> = {};
    for (;;) {
      skipWhitespace();
      if (text.startsWith('/>', i)) {
        i += 2;
        return { name, attributes, children: [] };
      }
      if (at(i) === '>') {
        i += 1;
        break;
      }
      const attrMatch = /^[A-Za-z_][\w.:-]*/.exec(text.slice(i));
      const attr = attrMatch ? attrMatch[0] : fail('expected attribute name');
      i += attr.length;
      skipWhitespace();
      if (at(i) !== '=') fail('expected =');
      i += 1;
      skipWhitespace();
      const quote = at(i);
      if (quote !== '"' && quote !== "'") fail('expected quoted value');
      i += 1;
      const end = text.indexOf(quote, i);
      if (end < 0) fail('unterminated attribute');
      attributes[attr] = decodeEntities(text.slice(i, end));
      i = end + 1;
    }
    const children: (XmlElement | string)[] = [];
    for (;;) {
      if (i >= n) fail(`unclosed <${name}>`);
      if (text.startsWith('</', i)) {
        const end = text.indexOf('>', i);
        if (end < 0) fail('unterminated close tag');
        const closeName = text.slice(i + 2, end).trim();
        if (closeName !== name) fail(`mismatched </${closeName}> for <${name}>`);
        i = end + 1;
        return { name, attributes, children };
      }
      if (at(i) === '<') {
        if (text.startsWith('<!--', i)) {
          const end = text.indexOf('-->', i);
          if (end < 0) fail('unterminated comment');
          i = end + 3;
          continue;
        }
        if (text.startsWith('<![CDATA[', i)) {
          const end = text.indexOf(']]>', i);
          if (end < 0) fail('unterminated CDATA');
          children.push(text.slice(i + 9, end));
          i = end + 3;
          continue;
        }
        if (text.startsWith('<?', i)) {
          const end = text.indexOf('?>', i);
          if (end < 0) fail('unterminated processing instruction');
          i = end + 2;
          continue;
        }
        children.push(parseElement());
        continue;
      }
      const next = text.indexOf('<', i);
      const stop = next < 0 ? n : next;
      children.push(decodeEntities(text.slice(i, stop)));
      i = stop;
    }
  };

  for (;;) {
    skipWhitespace();
    if (i >= n) fail('no root element');
    if (text.startsWith('<?', i)) {
      const end = text.indexOf('?>', i);
      if (end < 0) fail('unterminated processing instruction');
      i = end + 2;
      continue;
    }
    if (text.startsWith('<!--', i)) {
      const end = text.indexOf('-->', i);
      if (end < 0) fail('unterminated comment');
      i = end + 3;
      continue;
    }
    break;
  }
  return parseElement();
}

/** Element children only. */
export function elements(node: XmlElement): XmlElement[] {
  return node.children.filter((child): child is XmlElement => typeof child !== 'string');
}

/** Direct child elements with the given tag name. */
export function childrenNamed(node: XmlElement, name: string): XmlElement[] {
  return elements(node).filter((child) => child.name === name);
}

/** Concatenated text content (direct text children only). */
export function textOf(node: XmlElement): string {
  return node.children.filter((child): child is string => typeof child === 'string').join('');
}
