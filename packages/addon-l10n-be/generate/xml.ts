/**
 * Minimal XML reader for the Odoo data file subset used by
 * l10n_be/data/account_tax_report_data.xml: elements, attributes, text and
 * character entities. No namespaces, DTDs or processing instructions beyond
 * skipping '<?xml ...?>'.
 */

export interface XmlElement {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  readonly text: string;
}

interface MutableElement {
  name: string;
  attrs: Record<string, string>;
  children: MutableElement[];
  text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return ENTITIES[entity] ?? match;
  });
}

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*"([^"]*)"/g;
  let match = re.exec(source);
  while (match) {
    attrs[match[1] as string] = decodeEntities(match[2] as string);
    match = re.exec(source);
  }
  return attrs;
}

/** Index of the '>' closing the tag that starts at lt, ignoring quoted '>'. */
function tagEnd(text: string, lt: number): number {
  let quote: string | null = null;
  for (let i = lt + 1; i < text.length; i += 1) {
    const c = text[i] as string;
    if (quote) {
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      continue;
    }
    if (c === '>') return i;
  }
  return text.length;
}

function appendText(element: MutableElement, text: string): void {
  if (text !== '') element.text += decodeEntities(text);
}

/** Parse a document and return its root element (the first top-level element). */
export function parseXml(source: string): XmlElement {
  const document: MutableElement = { name: '#document', attrs: {}, children: [], text: '' };
  const stack: MutableElement[] = [document];
  let i = 0;
  while (i < source.length) {
    const lt = source.indexOf('<', i);
    if (lt === -1) {
      appendText(stack[stack.length - 1] as MutableElement, source.slice(i));
      break;
    }
    appendText(stack[stack.length - 1] as MutableElement, source.slice(i, lt));
    if (source.startsWith('<?', lt)) {
      i = source.indexOf('?>', lt) + 2;
      continue;
    }
    if (source.startsWith('<!--', lt)) {
      i = source.indexOf('-->', lt) + 3;
      continue;
    }
    if (source.startsWith('</', lt)) {
      stack.pop();
      i = source.indexOf('>', lt) + 1;
      continue;
    }
    const gt = tagEnd(source, lt);
    const raw = source.slice(lt + 1, gt);
    const selfClosing = raw.endsWith('/');
    const body = selfClosing ? raw.slice(0, -1) : raw;
    const space = body.search(/\s/);
    const name = space === -1 ? body : body.slice(0, space);
    const element: MutableElement = {
      name,
      attrs: space === -1 ? {} : parseAttrs(body.slice(space)),
      children: [],
      text: '',
    };
    (stack[stack.length - 1] as MutableElement).children.push(element);
    if (!selfClosing) stack.push(element);
    i = gt + 1;
  }
  return document.children[0] ?? document;
}

/** First child element with the given name. */
export function child(element: XmlElement, name: string): XmlElement | null {
  return element.children.find((c) => c.name === name) ?? null;
}

/** All child elements with the given name. */
export function childrenNamed(element: XmlElement, name: string): XmlElement[] {
  return element.children.filter((c) => c.name === name);
}

/** The text of the first field named fieldName, trimmed, or null. */
export function fieldText(element: XmlElement, fieldName: string): string | null {
  const field = element.children.find((c) => c.name === 'field' && c.attrs['name'] === fieldName);
  if (!field) return null;
  const text = field.text.trim();
  return text === '' ? null : text;
}
