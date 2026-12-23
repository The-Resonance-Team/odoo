// Minimal XML element tree, enough for the Odoo test helpers of
// l10n_account_edi_ubl_cii_tests. Odoo uses lxml; this port keeps the same
// tag representation ("{namespace}local"), attributes, text/tail and parent
// links, but only the subset of the XML syntax the addon's fixtures use.
//
// Differences from lxml, on purpose: comments and processing instructions are
// dropped, and serializeXml emits a normalized document (every namespace
// declared with a generated prefix on the root) rather than the original
// prefix layout.

export class XmlParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'XmlParseError';
  }
}

export interface XmlElement {
  /** lxml-style name: "{namespace}local" or "local". */
  tag: string;
  attrib: Record<string, string>;
  text: string | null;
  tail: string | null;
  children: XmlElement[];
  parent: XmlElement | null;
}

const DOCUMENT_TAG = '#document';

interface OpenElement {
  readonly element: XmlElement;
  readonly rawName: string;
  readonly namespaces: Readonly<Record<string, string>>;
}

/** Parse a well-formed XML document into its root element. */
export function parseXml(source: string): XmlElement {
  const documentElement = createElement(DOCUMENT_TAG, {}, null);
  const stack: OpenElement[] = [
    { element: documentElement, rawName: DOCUMENT_TAG, namespaces: {} },
  ];
  let position = 0;

  const appendText = (value: string): void => {
    if (!value) {
      return;
    }
    const top = stack[stack.length - 1]?.element;
    if (!top) {
      return;
    }
    const previous = top.children[top.children.length - 1];
    if (previous) {
      previous.tail = (previous.tail ?? '') + value;
    } else {
      top.text = (top.text ?? '') + value;
    }
  };

  while (position < source.length) {
    const opening = source.indexOf('<', position);
    if (opening === -1) {
      appendText(decodeEntities(source.slice(position)));
      break;
    }
    if (opening > position) {
      appendText(decodeEntities(source.slice(position, opening)));
    }
    if (source.startsWith('<!--', opening)) {
      position = skipUntil(source, opening + 4, '-->');
    } else if (source.startsWith('<![CDATA[', opening)) {
      const end = source.indexOf(']]>', opening + 9);
      if (end === -1) {
        throw new XmlParseError('Unterminated CDATA section');
      }
      appendText(source.slice(opening + 9, end));
      position = end + 3;
    } else if (source.startsWith('<?', opening)) {
      position = skipUntil(source, opening + 2, '?>');
    } else if (source.startsWith('<!', opening)) {
      // A declaration such as <!DOCTYPE ...>, with an optional internal subset.
      position = skipDeclaration(source, opening);
    } else if (source.startsWith('</', opening)) {
      const end = source.indexOf('>', opening);
      if (end === -1) {
        throw new XmlParseError('Unterminated closing tag');
      }
      const rawName = source.slice(opening + 2, end).trim();
      const top = stack.pop();
      if (!top || top.rawName !== rawName) {
        throw new XmlParseError(`Unexpected closing tag </${rawName}>`);
      }
      position = end + 1;
    } else {
      const end = findTagEnd(source, opening);
      const body = source.slice(opening + 1, end);
      const selfClosing = body.trimEnd().endsWith('/');
      const content = selfClosing ? body.trimEnd().slice(0, -1) : body;
      const parsed = parseOpenTag(content);
      const parent = stack[stack.length - 1];
      if (!parent) {
        throw new XmlParseError('A tag outside the document');
      }
      const namespaces = {
        ...parent.namespaces,
        ...namespaceDeclarations(parsed.attributes),
      };
      const element = createElement(
        resolveName(parsed.name, namespaces, false),
        resolveAttributes(parsed.attributes, namespaces),
        parent.element,
      );
      parent.element.children.push(element);
      if (!selfClosing) {
        stack.push({ element, rawName: parsed.name, namespaces });
      }
      position = end + 1;
    }
  }

  if (stack.length !== 1) {
    throw new XmlParseError(`Unclosed element <${stack[stack.length - 1]?.rawName}>`);
  }
  const root = documentElement.children[0];
  if (!root) {
    throw new XmlParseError('No root element');
  }
  if (documentElement.children.length > 1) {
    throw new XmlParseError('Multiple root elements');
  }
  root.parent = null;
  return root;
}

function createElement(
  tag: string,
  attrib: Record<string, string>,
  parent: XmlElement | null,
): XmlElement {
  return { tag, attrib, text: null, tail: null, children: [], parent };
}

function skipUntil(source: string, from: number, terminator: string): number {
  const end = source.indexOf(terminator, from);
  if (end === -1) {
    throw new XmlParseError(`Missing ${terminator}`);
  }
  return end + terminator.length;
}

function skipDeclaration(source: string, opening: number): number {
  let position = opening + 2;
  let depth = 0;
  while (position < source.length) {
    const character = source[position];
    if (character === '[') {
      depth += 1;
    } else if (character === ']') {
      depth -= 1;
    } else if (character === '>' && depth <= 0) {
      return position + 1;
    }
    position += 1;
  }
  throw new XmlParseError('Unterminated declaration');
}

function findTagEnd(source: string, opening: number): number {
  let quote: string | null = null;
  for (let position = opening + 1; position < source.length; position += 1) {
    const character = source[position];
    if (quote) {
      if (character === quote) {
        quote = null;
      }
    } else if (character === '"' || character === "'") {
      quote = character;
    } else if (character === '>') {
      return position;
    }
  }
  throw new XmlParseError('Unterminated tag');
}

function parseOpenTag(content: string): {
  name: string;
  attributes: readonly (readonly [string, string])[];
} {
  const nameMatch = /^[^\s]+/.exec(content);
  if (!nameMatch) {
    throw new XmlParseError('A tag without a name');
  }
  const name = nameMatch[0];
  const attributes: [string, string][] = [];
  const attributePattern = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
  const rest = content.slice(name.length);
  let match: RegExpExecArray | null;
  while ((match = attributePattern.exec(rest)) !== null) {
    attributes.push([match[1] ?? '', match[3] ?? match[4] ?? '']);
  }
  return { name, attributes };
}

function namespaceDeclarations(
  attributes: readonly (readonly [string, string])[],
): Record<string, string> {
  const namespaces: Record<string, string> = {};
  for (const [name, value] of attributes) {
    if (name === 'xmlns') {
      namespaces[''] = value;
    } else if (name.startsWith('xmlns:')) {
      namespaces[name.slice('xmlns:'.length)] = value;
    }
  }
  return namespaces;
}

function resolveAttributes(
  attributes: readonly (readonly [string, string])[],
  namespaces: Readonly<Record<string, string>>,
): Record<string, string> {
  const resolved: Record<string, string> = {};
  for (const [name, value] of attributes) {
    if (name === 'xmlns' || name.startsWith('xmlns:')) {
      continue;
    }
    resolved[resolveName(name, namespaces, true)] = decodeEntities(value);
  }
  return resolved;
}

function resolveName(
  rawName: string,
  namespaces: Readonly<Record<string, string>>,
  isAttribute: boolean,
): string {
  const separator = rawName.indexOf(':');
  if (separator !== -1) {
    const prefix = rawName.slice(0, separator);
    const namespace = namespaces[prefix];
    if (namespace === undefined) {
      throw new XmlParseError(`Undeclared namespace prefix "${prefix}"`);
    }
    return `{${namespace}}${rawName.slice(separator + 1)}`;
  }
  const defaultNamespace = namespaces[''];
  if (!isAttribute && defaultNamespace) {
    return `{${defaultNamespace}}${rawName}`;
  }
  return rawName;
}

function decodeEntities(value: string): string {
  if (!value.includes('&')) {
    return value;
  }
  return value.replace(
    /&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]*);/g,
    (match, body: string) => {
      if (body.startsWith('#x')) {
        return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
      }
      if (body.startsWith('#')) {
        return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
      }
      const predefined: Record<string, string> = {
        amp: '&',
        lt: '<',
        gt: '>',
        quot: '"',
        apos: "'",
      };
      const decoded = predefined[body];
      if (decoded === undefined) {
        throw new XmlParseError(`Undefined entity &${body};`);
      }
      return decoded;
    },
  );
}
