// Minimal XML parser for DPO API responses. Source behavior:
// odoo-old/addons/payment_dpo/models/payment_provider.py:48-54 (pinned
// 67611077d3ee), which uses xml.etree.ElementTree.fromstring.
//
// Only the subset the addon observes is modeled: elements, attributes, the
// leading text of an element (ElementTree's `element.text`), CDATA, comments,
// processing instructions, the five predefined entities and numeric character
// references. Tail text, namespaces and DTD content are not modeled.

export interface XmlElement {
  readonly tag: string;
  readonly attributes: Readonly<Record<string, string>>;
  /** Text before the first child element, like ElementTree's `element.text`. */
  readonly text: string;
  readonly children: readonly XmlElement[];
}

interface Cursor {
  readonly source: string;
  index: number;
}

const NAME_START = /[A-Za-z_:]/;
const NAME_CHAR = /[A-Za-z0-9_:.-]/;
const WHITESPACE = /\s/;

function skipWhitespace(cursor: Cursor): void {
  while (cursor.index < cursor.source.length && WHITESPACE.test(cursor.source[cursor.index])) {
    cursor.index += 1;
  }
}

function expect(cursor: Cursor, char: string): void {
  if (cursor.source[cursor.index] !== char) {
    throw new Error(`Expected '${char}' at offset ${cursor.index}`);
  }
}

function skipPast(cursor: Cursor, terminator: string): void {
  const end = cursor.source.indexOf(terminator, cursor.index);
  if (end === -1) {
    throw new Error(`Unterminated XML construct, expected ${terminator}`);
  }
  cursor.index = end + terminator.length;
}

function readName(cursor: Cursor): string {
  const source = cursor.source;
  const start = cursor.index;
  if (!NAME_START.test(source[cursor.index] ?? '')) {
    throw new Error(`Expected an XML name at offset ${cursor.index}`);
  }
  cursor.index += 1;
  while (cursor.index < source.length && NAME_CHAR.test(source[cursor.index])) {
    cursor.index += 1;
  }
  return source.slice(start, cursor.index);
}

function readAttributes(cursor: Cursor): Record<string, string> {
  const source = cursor.source;
  const attributes: Record<string, string> = {};
  for (;;) {
    skipWhitespace(cursor);
    const char = source[cursor.index];
    if (char === undefined || char === '>' || char === '/') {
      return attributes;
    }
    const name = readName(cursor);
    skipWhitespace(cursor);
    if (source[cursor.index] !== '=') {
      throw new Error(`Expected '=' after attribute ${name}`);
    }
    cursor.index += 1;
    skipWhitespace(cursor);
    const quote = source[cursor.index];
    if (quote !== '"' && quote !== "'") {
      throw new Error(`Expected a quoted value for attribute ${name}`);
    }
    const end = source.indexOf(quote, cursor.index + 1);
    if (end === -1) {
      throw new Error(`Unterminated value for attribute ${name}`);
    }
    attributes[name] = decodeEntities(source.slice(cursor.index + 1, end));
    cursor.index = end + 1;
  }
}

function parseElement(cursor: Cursor): XmlElement {
  const source = cursor.source;
  if (source[cursor.index] !== '<') {
    throw new Error(`Expected '<' at offset ${cursor.index}`);
  }
  cursor.index += 1;
  const tag = readName(cursor);
  const attributes = readAttributes(cursor);
  if (source[cursor.index] === '/') {
    cursor.index += 1;
    expect(cursor, '>');
    cursor.index += 1;
    return { tag, attributes, text: '', children: [] };
  }
  expect(cursor, '>');
  cursor.index += 1;

  let text = '';
  const children: XmlElement[] = [];
  for (;;) {
    if (cursor.index >= source.length) {
      throw new Error(`Unclosed XML element <${tag}>`);
    }
    if (source.startsWith('</', cursor.index)) {
      cursor.index += 2;
      const closing = readName(cursor);
      if (closing !== tag) {
        throw new Error(`Mismatched XML closing tag </${closing}> for <${tag}>`);
      }
      skipWhitespace(cursor);
      expect(cursor, '>');
      cursor.index += 1;
      return { tag, attributes, text, children };
    }
    if (source.startsWith('<!--', cursor.index)) {
      skipPast(cursor, '-->');
      continue;
    }
    if (source.startsWith('<![CDATA[', cursor.index)) {
      const start = cursor.index + '<![CDATA['.length;
      const end = source.indexOf(']]>', start);
      if (end === -1) {
        throw new Error('Unterminated CDATA section');
      }
      if (children.length === 0) {
        text += source.slice(start, end);
      }
      cursor.index = end + ']]>'.length;
      continue;
    }
    if (source.startsWith('<?', cursor.index)) {
      skipPast(cursor, '?>');
      continue;
    }
    if (source.startsWith('<!', cursor.index)) {
      skipPast(cursor, '>');
      continue;
    }
    if (source[cursor.index] === '<') {
      children.push(parseElement(cursor));
      continue;
    }
    const end = source.indexOf('<', cursor.index);
    if (end === -1) {
      throw new Error(`Unclosed XML element <${tag}>`);
    }
    if (children.length === 0) {
      text += decodeEntities(source.slice(cursor.index, end));
    }
    cursor.index = end;
  }
}

/**
 * Parse one XML document and return its root element. Throws on malformed
 * input, as ElementTree does.
 */
export function parseXml(content: string): XmlElement {
  const source = content.charCodeAt(0) === 0xfeff ? content.slice(1) : content;
  const cursor: Cursor = { source, index: 0 };
  for (;;) {
    skipWhitespace(cursor);
    if (cursor.index >= source.length) {
      throw new Error('No XML root element');
    }
    if (source.startsWith('<?', cursor.index)) {
      skipPast(cursor, '?>');
      continue;
    }
    if (source.startsWith('<!--', cursor.index)) {
      skipPast(cursor, '-->');
      continue;
    }
    if (source.startsWith('<!', cursor.index)) {
      skipPast(cursor, '>');
      continue;
    }
    break;
  }
  const root = parseElement(cursor);
  for (;;) {
    skipWhitespace(cursor);
    if (cursor.index >= source.length) {
      return root;
    }
    if (source.startsWith('<!--', cursor.index)) {
      skipPast(cursor, '-->');
      continue;
    }
    if (source.startsWith('<?', cursor.index)) {
      skipPast(cursor, '?>');
      continue;
    }
    throw new Error(`Unexpected content after the XML root element at offset ${cursor.index}`);
  }
}

function decodeEntities(value: string): string {
  let decoded = '';
  let index = 0;
  while (index < value.length) {
    const ampersand = value.indexOf('&', index);
    if (ampersand === -1) {
      decoded += value.slice(index);
      break;
    }
    decoded += value.slice(index, ampersand);
    const semicolon = value.indexOf(';', ampersand + 1);
    if (semicolon === -1) {
      throw new Error('Unterminated XML entity');
    }
    decoded += decodeEntity(value.slice(ampersand + 1, semicolon));
    index = semicolon + 1;
  }
  return decoded;
}

function decodeEntity(entity: string): string {
  if (entity.startsWith('#x')) {
    return decodeCodePoint(entity.slice(2), 16, 'x');
  }
  if (entity.startsWith('#')) {
    return decodeCodePoint(entity.slice(1), 10, '');
  }
  switch (entity) {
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
      throw new Error(`Undefined XML entity &${entity};`);
  }
}

function decodeCodePoint(digits: string, radix: number, prefix: string): string {
  if (!(radix === 16 ? /^[0-9A-Fa-f]+$/ : /^[0-9]+$/).test(digits)) {
    throw new Error(`Invalid XML character reference &#${prefix}${digits};`);
  }
  return String.fromCodePoint(Number.parseInt(digits, radix));
}
