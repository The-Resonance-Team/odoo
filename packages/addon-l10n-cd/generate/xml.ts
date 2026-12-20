/**
 * Minimal XML reader for Odoo data files: elements, attributes, text and
 * comments. The l10n_cd data is plain nested markup, so a full XML library is
 * not needed and the package stays dependency-free.
 */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly (XmlElement | string)[];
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
    if (body.startsWith('#x')) return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    if (body.startsWith('#')) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? whole;
  });
}

export function parseXml(text: string): XmlElement {
  let i = 0;
  const n = text.length;

  const skipMisc = (): void => {
    for (;;) {
      while (i < n && /\s/.test(text[i] as string)) i += 1;
      if (text.startsWith('<?', i)) {
        const end = text.indexOf('?>', i);
        i = end < 0 ? n : end + 2;
        continue;
      }
      if (text.startsWith('<!--', i)) {
        const end = text.indexOf('-->', i);
        i = end < 0 ? n : end + 3;
        continue;
      }
      if (text.startsWith('<!', i)) {
        const end = text.indexOf('>', i);
        i = end < 0 ? n : end + 1;
        continue;
      }
      return;
    }
  };

  const parseElement = (): XmlElement => {
    if (text[i] !== '<') throw new Error(`expected '<' at ${i}`);
    i += 1;
    let tag = '';
    while (i < n && !/[\s/>]/.test(text[i] as string)) {
      tag += text[i];
      i += 1;
    }
    const attrs: Record<string, string> = {};
    for (;;) {
      while (i < n && /\s/.test(text[i] as string)) i += 1;
      if (text.startsWith('/>', i)) {
        i += 2;
        return { tag, attrs, children: [] };
      }
      if (text[i] === '>') {
        i += 1;
        break;
      }
      let name = '';
      while (i < n && !/[\s=]/.test(text[i] as string)) {
        name += text[i];
        i += 1;
      }
      while (i < n && /\s/.test(text[i] as string)) i += 1;
      if (text[i] !== '=') throw new Error(`expected '=' after ${name}`);
      i += 1;
      while (i < n && /\s/.test(text[i] as string)) i += 1;
      const quote = text[i];
      if (quote !== '"' && quote !== "'") throw new Error(`expected quote for ${name}`);
      i += 1;
      const end = text.indexOf(quote, i);
      if (end < 0) throw new Error(`unterminated attribute ${name}`);
      attrs[name] = decode(text.slice(i, end));
      i = end + 1;
    }
    const children: (XmlElement | string)[] = [];
    for (;;) {
      if (i >= n) throw new Error(`unclosed <${tag}>`);
      if (text.startsWith('</', i)) {
        i = text.indexOf('>', i) + 1;
        return { tag, attrs, children };
      }
      if (text.startsWith('<!--', i)) {
        const end = text.indexOf('-->', i);
        i = end < 0 ? n : end + 3;
        continue;
      }
      if (text[i] === '<') {
        children.push(parseElement());
        continue;
      }
      let chunk = '';
      while (i < n && text[i] !== '<') {
        chunk += text[i];
        i += 1;
      }
      children.push(decode(chunk));
    }
  };

  skipMisc();
  const root = parseElement();
  skipMisc();
  return root;
}

export function elements(el: XmlElement): XmlElement[] {
  return el.children.filter((child): child is XmlElement => typeof child !== 'string');
}

export function textOf(el: XmlElement): string {
  return el.children
    .map((child) => (typeof child === 'string' ? child : textOf(child)))
    .join('')
    .trim();
}
