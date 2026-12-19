// Minimal XML element tree for the board arch helpers.
//
// Odoo parses board arches with the browser DOMParser and serializes them with
// XMLSerializer (odoo-old/addons/board/models/board.py:17-44,
// addons/board/static/src/board_view.js:7-59). This module is the pure
// equivalent without a DOM: text in, a small element tree out, and back.
// Comments and processing instructions are dropped; text nodes are kept.

export interface XmlText {
  readonly text: string;
}

export interface XmlElement {
  readonly tag: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
}

export type XmlNode = XmlElement | XmlText;

export class XmlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'XmlError';
  }
}

export function isXmlElement(node: XmlNode): node is XmlElement {
  return 'tag' in node;
}

const NAME_START = /[A-Za-z_:]/;
const NAME_CHAR = /[A-Za-z0-9_:.-]/;
const WHITESPACE = /\s/;

class Scanner {
  index = 0;

  constructor(readonly source: string) {}

  get done(): boolean {
    return this.index >= this.source.length;
  }

  peek(): string {
    return this.source[this.index] ?? '';
  }

  startsWith(value: string): boolean {
    return this.source.startsWith(value, this.index);
  }

  skipWhitespace(): void {
    while (!this.done && WHITESPACE.test(this.peek())) {
      this.index += 1;
    }
  }

  readUntil(terminator: string, what: string): string {
    const end = this.source.indexOf(terminator, this.index);
    if (end === -1) {
      throw new XmlError(`unterminated ${what}`);
    }
    const value = this.source.slice(this.index, end);
    this.index = end + terminator.length;
    return value;
  }

  readName(): string {
    if (!NAME_START.test(this.peek())) {
      throw new XmlError(`expected a name at offset ${this.index}`);
    }
    const start = this.index;
    while (!this.done && NAME_CHAR.test(this.peek())) {
      this.index += 1;
    }
    return this.source.slice(start, this.index);
  }

  expect(value: string): void {
    if (!this.startsWith(value)) {
      throw new XmlError(`expected '${value}' at offset ${this.index}`);
    }
    this.index += value.length;
  }

  skipMisc(): void {
    for (;;) {
      this.skipWhitespace();
      if (this.startsWith('<!--')) {
        this.readUntil('-->', 'comment');
      } else if (this.startsWith('<?')) {
        this.readUntil('?>', 'processing instruction');
      } else if (this.startsWith('<!DOCTYPE')) {
        this.readUntil('>', 'doctype');
      } else {
        return;
      }
    }
  }
}

function parseElement(scanner: Scanner): XmlElement {
  scanner.expect('<');
  const tag = scanner.readName();
  const attributes: Record<string, string> = {};
  for (;;) {
    scanner.skipWhitespace();
    if (scanner.startsWith('/>')) {
      scanner.index += 2;
      return { tag, attributes, children: [] };
    }
    if (scanner.startsWith('>')) {
      scanner.index += 1;
      break;
    }
    const name = scanner.readName();
    scanner.skipWhitespace();
    scanner.expect('=');
    scanner.skipWhitespace();
    const quote = scanner.peek();
    if (quote !== '"' && quote !== "'") {
      throw new XmlError(`expected a quoted attribute value for '${name}'`);
    }
    scanner.index += 1;
    attributes[name] = decodeEntities(scanner.readUntil(quote, 'attribute value'));
  }

  const children: XmlNode[] = [];
  for (;;) {
    if (scanner.done) {
      throw new XmlError(`unclosed <${tag}>`);
    }
    if (scanner.startsWith('</')) {
      scanner.index += 2;
      const closing = scanner.readName();
      if (closing !== tag) {
        throw new XmlError(`expected </${tag}> but found </${closing}>`);
      }
      scanner.skipWhitespace();
      scanner.expect('>');
      return { tag, attributes, children };
    }
    if (scanner.startsWith('<!--')) {
      scanner.readUntil('-->', 'comment');
      continue;
    }
    if (scanner.startsWith('<?')) {
      scanner.readUntil('?>', 'processing instruction');
      continue;
    }
    if (scanner.startsWith('<![CDATA[')) {
      scanner.index += '<![CDATA['.length;
      children.push({ text: scanner.readUntil(']]>', 'CDATA section') });
      continue;
    }
    if (scanner.startsWith('<')) {
      children.push(parseElement(scanner));
      continue;
    }
    const start = scanner.index;
    while (!scanner.done && !scanner.startsWith('<')) {
      scanner.index += 1;
    }
    children.push({ text: decodeEntities(scanner.source.slice(start, scanner.index)) });
  }
}

export function parseXml(source: string): XmlElement {
  const scanner = new Scanner(source);
  scanner.skipMisc();
  if (!scanner.startsWith('<')) {
    throw new XmlError('expected a root element');
  }
  const root = parseElement(scanner);
  scanner.skipMisc();
  if (!scanner.done) {
    throw new XmlError(`unexpected content after the root element at offset ${scanner.index}`);
  }
  return root;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  apos: "'",
  gt: '>',
  lt: '<',
  quot: '"',
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z]+);/g, (match, body: string) => {
    if (body.startsWith('#x')) {
      return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    }
    if (body.startsWith('#')) {
      return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    }
    return ENTITIES[body] ?? match;
  });
}

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttribute(value: string): string {
  return escapeText(value).replace(/"/g, '&quot;');
}

export function serializeXml(element: XmlElement): string {
  const attributes = Object.entries(element.attributes)
    .map(([name, value]) => ` ${name}="${escapeAttribute(value)}"`)
    .join('');
  const children = element.children
    .map((child) => (isXmlElement(child) ? serializeXml(child) : escapeText(child.text)))
    .join('');
  if (children === '') {
    return `<${element.tag}${attributes}/>`;
  }
  return `<${element.tag}${attributes}>${children}</${element.tag}>`;
}

export function childElements(element: XmlElement): XmlElement[] {
  return element.children.filter(isXmlElement);
}

export function findChild(element: XmlElement, tag: string): XmlElement | undefined {
  return childElements(element).find((child) => child.tag === tag);
}

export function visitElements(element: XmlElement, visit: (element: XmlElement) => void): void {
  visit(element);
  for (const child of childElements(element)) {
    visitElements(child, visit);
  }
}

export function withAttribute(element: XmlElement, name: string, value: string): XmlElement {
  return {
    ...element,
    attributes: { ...element.attributes, [name]: value },
  };
}
