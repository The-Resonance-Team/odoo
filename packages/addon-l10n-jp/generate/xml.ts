// Minimal XML reader for the pinned l10n_jp report data files: elements,
// attributes and text. No DTD, namespaces or CDATA are needed by those files.
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
}

export type XmlNode = XmlElement | string;

interface MutableElement {
  tag: string;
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

function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    }
    if (body.startsWith('#')) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? whole;
  });
}

function isSpace(c: string | undefined): boolean {
  return c === ' ' || c === '\t' || c === '\n' || c === '\r';
}

/** Parse one XML document and return its root element. */
export function parseXml(source: string): XmlElement {
  const document: MutableElement = { tag: '#document', attrs: {}, children: [] };
  const stack: MutableElement[] = [document];
  const n = source.length;
  let i = 0;
  const current = (): MutableElement => {
    const el = stack[stack.length - 1];
    if (!el) throw new Error('xml: unbalanced document');
    return el;
  };
  const pushText = (raw: string): void => {
    if (raw !== '') current().children.push(decodeEntities(raw));
  };

  while (i < n) {
    const lt = source.indexOf('<', i);
    if (lt === -1) {
      pushText(source.slice(i));
      break;
    }
    if (lt > i) pushText(source.slice(i, lt));
    if (source.startsWith('<!--', lt)) {
      i = source.indexOf('-->', lt) + 3;
      continue;
    }
    if (source.startsWith('<?', lt)) {
      i = source.indexOf('?>', lt) + 2;
      continue;
    }
    if (source.startsWith('<!', lt)) {
      i = source.indexOf('>', lt) + 1;
      continue;
    }
    if (source.startsWith('</', lt)) {
      const gt = source.indexOf('>', lt);
      const tag = source.slice(lt + 2, gt).trim();
      const closed = stack.pop();
      if (!closed || closed.tag !== tag) throw new Error(`xml: mismatched closing tag ${tag}`);
      i = gt + 1;
      continue;
    }

    let j = lt + 1;
    while (j < n && !isSpace(source[j]) && source[j] !== '>' && source[j] !== '/') j += 1;
    const tag = source.slice(lt + 1, j);
    const attrs: Record<string, string> = {};
    let selfClosing = false;
    for (;;) {
      while (j < n && isSpace(source[j])) j += 1;
      if (j >= n) throw new Error(`xml: unterminated tag ${tag}`);
      if (source[j] === '/') {
        if (source[j + 1] !== '>') throw new Error(`xml: bad self-closing tag ${tag}`);
        selfClosing = true;
        j += 2;
        break;
      }
      if (source[j] === '>') {
        j += 1;
        break;
      }
      const nameStart = j;
      while (j < n && !isSpace(source[j]) && source[j] !== '=' && source[j] !== '>') j += 1;
      const name = source.slice(nameStart, j);
      while (j < n && isSpace(source[j])) j += 1;
      if (source[j] !== '=') throw new Error(`xml: attribute ${name} without value`);
      j += 1;
      while (j < n && isSpace(source[j])) j += 1;
      const quote = source[j];
      if (quote !== '"' && quote !== "'") throw new Error(`xml: unquoted attribute ${name}`);
      const valueStart = j + 1;
      const valueEnd = source.indexOf(quote, valueStart);
      attrs[name] = decodeEntities(source.slice(valueStart, valueEnd));
      j = valueEnd + 1;
    }
    const element: MutableElement = { tag, attrs, children: [] };
    current().children.push(element);
    if (!selfClosing) stack.push(element);
    i = j;
  }
  if (stack.length !== 1) throw new Error('xml: unclosed elements');
  const root = document.children.find(
    (child): child is MutableElement => typeof child !== 'string',
  );
  if (!root) throw new Error('xml: empty document');
  return root;
}
