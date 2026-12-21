/**
 * Minimal XML reader for the pinned Odoo data files (elements, attributes,
 * text, comments, processing instructions and the five predefined entities).
 * It is a generator-time helper only; the deployed package ships the parsed
 * JSON, never the XML.
 */
export interface XmlNode {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
  readonly text: string;
}

interface MutableNode {
  tag: string;
  attrs: Record<string, string>;
  children: MutableNode[];
  text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity.startsWith('#x')) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return ENTITIES[entity] ?? match;
  });
}

export function parseXml(source: string): XmlNode {
  const document: MutableNode = { tag: '#document', attrs: {}, children: [], text: '' };
  const stack: MutableNode[] = [document];
  const n = source.length;
  let i = 0;
  while (i < n) {
    const lt = source.indexOf('<', i);
    if (lt < 0) {
      current().text += decodeEntities(source.slice(i));
      break;
    }
    if (lt > i) current().text += decodeEntities(source.slice(i, lt));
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
      stack.pop();
      i = source.indexOf('>', lt) + 1;
      continue;
    }
    let j = lt + 1;
    while (j < n && !/\s/.test(source[j] as string) && source[j] !== '>' && source[j] !== '/')
      j += 1;
    const tag = source.slice(lt + 1, j);
    const attrs: Record<string, string> = {};
    let selfClosing = false;
    while (j < n) {
      while (j < n && /\s/.test(source[j] as string)) j += 1;
      if (source[j] === '/' && source[j + 1] === '>') {
        selfClosing = true;
        j += 2;
        break;
      }
      if (source[j] === '>') {
        j += 1;
        break;
      }
      let k = j;
      while (k < n && !/[\s=/>]/.test(source[k] as string)) k += 1;
      const name = source.slice(j, k);
      while (k < n && /\s/.test(source[k] as string)) k += 1;
      if (source[k] === '=') {
        k += 1;
        while (k < n && /\s/.test(source[k] as string)) k += 1;
        const quote = source[k];
        const end = source.indexOf(quote as string, k + 1);
        attrs[name] = decodeEntities(source.slice(k + 1, end));
        j = end + 1;
      } else {
        attrs[name] = '';
        j = k;
      }
    }
    const node: MutableNode = { tag, attrs, children: [], text: '' };
    current().children.push(node);
    if (!selfClosing) stack.push(node);
    i = j;
  }
  return document;

  function current(): MutableNode {
    return stack[stack.length - 1] as MutableNode;
  }
}
