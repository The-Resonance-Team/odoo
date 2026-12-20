/**
 * Minimal XML parser for the Odoo data file subset used here: elements,
 * attributes, text, comments and the XML declaration. No CDATA, namespaces or
 * processing instructions beyond the prolog.
 */
export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
  /** Concatenated text directly inside the element, trimmed. */
  readonly text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decode(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    }
    if (body.startsWith('#')) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? whole;
  });
}

export function parseXml(source: string): XmlNode {
  let i = source.charCodeAt(0) === 0xfeff ? 1 : 0;
  const n = source.length;

  const skipSpace = (): void => {
    while (i < n && /\s/.test(source[i] as string)) i += 1;
  };

  const skipMisc = (): void => {
    for (;;) {
      skipSpace();
      if (source.startsWith('<?', i)) {
        i = source.indexOf('?>', i) + 2;
      } else if (source.startsWith('<!--', i)) {
        i = source.indexOf('-->', i) + 3;
      } else if (source.startsWith('<!DOCTYPE', i)) {
        i = source.indexOf('>', i) + 1;
      } else {
        return;
      }
    }
  };

  const parseElement = (): XmlNode => {
    if (source[i] !== '<') throw new Error(`expected '<' at ${i}`);
    i += 1;
    let tag = '';
    while (i < n && /[^\s/>]/.test(source[i] as string)) {
      tag += source[i];
      i += 1;
    }
    const attrs: Record<string, string> = {};
    for (;;) {
      skipSpace();
      if (source.startsWith('/>', i)) {
        i += 2;
        return { tag, attrs, children: [], text: '' };
      }
      if (source[i] === '>') {
        i += 1;
        break;
      }
      let name = '';
      while (i < n && /[^\s=/>]/.test(source[i] as string)) {
        name += source[i];
        i += 1;
      }
      skipSpace();
      if (source[i] !== '=') throw new Error(`attribute ${name} has no value`);
      i += 1;
      skipSpace();
      const quote = source[i];
      if (quote !== '"' && quote !== "'") throw new Error('unquoted attribute value');
      i += 1;
      const end = source.indexOf(quote as string, i);
      attrs[name] = decode(source.slice(i, end));
      i = end + 1;
    }
    const children: XmlNode[] = [];
    let text = '';
    for (;;) {
      const next = source.indexOf('<', i);
      if (next === -1) throw new Error(`unclosed element ${tag}`);
      text += source.slice(i, next);
      i = next;
      if (source.startsWith('</', i)) {
        const close = source.indexOf('>', i);
        i = close + 1;
        return { tag, attrs, children, text: decode(text).trim() };
      }
      if (source.startsWith('<!--', i)) {
        i = source.indexOf('-->', i) + 3;
        continue;
      }
      children.push(parseElement());
    }
  };

  skipMisc();
  return parseElement();
}
