/**
 * Tiny XML reader for the pinned Odoo data files.
 *
 * The l10n_lu data uses a narrow XML subset: elements, attributes, text,
 * comments and the XML declaration. No CDATA, namespaces or DTD content is
 * present. Text and attribute values are entity-decoded like lxml does, and
 * an element's text is the character data before its first child.
 */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  readonly text: string;
}

interface MutableElement {
  tag: string;
  attrs: Record<string, string>;
  children: MutableElement[];
  text: string;
  hasChild: boolean;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x') || body.startsWith('#X')) {
      return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    }
    if (body.startsWith('#')) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? whole;
  });
}

export function parseXml(source: string): XmlElement {
  const root: MutableElement = { tag: '#root', attrs: {}, children: [], text: '', hasChild: false };
  const stack: MutableElement[] = [root];
  const n = source.length;
  let i = 0;

  const current = (): MutableElement => stack[stack.length - 1] as MutableElement;

  const addText = (raw: string): void => {
    const el = current();
    if (el.hasChild) return;
    el.text += decodeEntities(raw);
  };

  while (i < n) {
    const lt = source.indexOf('<', i);
    if (lt < 0) {
      addText(source.slice(i));
      break;
    }
    if (lt > i) addText(source.slice(i, lt));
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
    let j = lt + 1;
    let quote: string | null = null;
    while (j < n) {
      const c = source[j] as string;
      if (quote) {
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'") {
        quote = c;
      } else if (c === '>') {
        break;
      }
      j += 1;
    }
    const raw = source.slice(lt + 1, j);
    i = j + 1;
    if (raw.startsWith('/')) {
      stack.pop();
      continue;
    }
    const selfClosing = raw.endsWith('/');
    const body = selfClosing ? raw.slice(0, -1) : raw;
    const space = body.search(/\s/);
    const tag = space < 0 ? body : body.slice(0, space);
    const attrText = space < 0 ? '' : body.slice(space);
    const attrs: Record<string, string> = {};
    const attrRe = /([^\s=/>]+)\s*=\s*"([^"]*)"/g;
    for (const m of attrText.matchAll(attrRe)) {
      attrs[m[1] as string] = decodeEntities(m[2] as string);
    }
    const parent = current();
    parent.hasChild = true;
    const el: MutableElement = { tag, attrs, children: [], text: '', hasChild: false };
    parent.children.push(el);
    if (!selfClosing) stack.push(el);
  }

  const top = root.children[0];
  if (!top) throw new Error('empty XML document');
  return top;
}

/** Depth-first element walk in document order. */
export function* walk(element: XmlElement): Generator<XmlElement> {
  yield element;
  for (const child of element.children) yield* walk(child);
}
