/**
 * Minimal XML reader for Odoo data files (record/field trees).
 *
 * Odoo loads these files with lxml and reads element text verbatim for char
 * fields (odoo/tools/convert.py:82-170: `data = node.text or ''`, only int and
 * float strip). This reader keeps the same text, decodes the five XML
 * entities plus numeric character references, and ignores comments,
 * processing instructions and the doctype. It is intentionally not a general
 * XML implementation: it is only used by the one-off generators.
 */
export interface XmlElement {
  readonly tag: string;
  readonly attributes: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
  /** Direct text content, in document order, entities decoded. */
  readonly text: string;
}

interface Frame {
  tag: string;
  attributes: Record<string, string>;
  children: XmlElement[];
  text: string;
}

const decodeEntities = (raw: string): string =>
  raw.replace(/&(#x?[0-9a-fA-F]+|amp|lt|gt|quot|apos);/g, (whole, entity: string) => {
    if (entity === 'amp') return '&';
    if (entity === 'lt') return '<';
    if (entity === 'gt') return '>';
    if (entity === 'quot') return '"';
    if (entity === 'apos') return "'";
    if (entity.startsWith('#x')) return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    if (entity.startsWith('#')) return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    return whole;
  });

const skipUntil = (source: string, from: number, marker: string): number => {
  const end = source.indexOf(marker, from);
  if (end < 0) throw new Error(`unterminated XML construct, expected ${marker}`);
  return end + marker.length;
};

export function parseXml(source: string): XmlElement {
  const root: Frame = { tag: '#document', attributes: {}, children: [], text: '' };
  const stack: Frame[] = [root];
  let i = source.charCodeAt(0) === 0xfeff ? 1 : 0;
  while (i < source.length) {
    const top = stack[stack.length - 1] as Frame;
    if (source[i] !== '<') {
      const next = source.indexOf('<', i);
      const end = next < 0 ? source.length : next;
      top.text += decodeEntities(source.slice(i, end));
      i = end;
      continue;
    }
    if (source.startsWith('<?', i)) {
      i = skipUntil(source, i, '?>');
      continue;
    }
    if (source.startsWith('<!--', i)) {
      i = skipUntil(source, i, '-->');
      continue;
    }
    if (source.startsWith('<!', i)) {
      i = skipUntil(source, i, '>');
      continue;
    }
    if (source.startsWith('</', i)) {
      const end = skipUntil(source, i, '>');
      const closed = stack.pop();
      if (!closed || closed.tag !== source.slice(i + 2, end - 1).trim()) {
        throw new Error(`mismatched XML close tag at ${i}`);
      }
      (stack[stack.length - 1] as Frame).children.push({
        tag: closed.tag,
        attributes: closed.attributes,
        children: closed.children,
        text: closed.text,
      });
      i = end;
      continue;
    }
    // Opening tag: <name attr="value" ...> or <name .../>
    let j = i + 1;
    while (j < source.length && !/[\s/>]/.test(source[j] as string)) j += 1;
    const tag = source.slice(i + 1, j);
    const attributes: Record<string, string> = {};
    let selfClosing = false;
    for (;;) {
      while (j < source.length && /\s/.test(source[j] as string)) j += 1;
      if (source[j] === '>') {
        j += 1;
        break;
      }
      if (source[j] === '/' && source[j + 1] === '>') {
        selfClosing = true;
        j += 2;
        break;
      }
      const nameStart = j;
      while (j < source.length && !/[\s=/>]/.test(source[j] as string)) j += 1;
      const name = source.slice(nameStart, j);
      while (j < source.length && /\s/.test(source[j] as string)) j += 1;
      if (source[j] !== '=') throw new Error(`malformed XML attribute ${name} at ${j}`);
      j += 1;
      while (j < source.length && /\s/.test(source[j] as string)) j += 1;
      const quote = source[j];
      if (quote !== '"' && quote !== "'") throw new Error(`unquoted XML attribute ${name}`);
      const valueEnd = source.indexOf(quote, j + 1);
      if (valueEnd < 0) throw new Error(`unterminated XML attribute ${name}`);
      attributes[name] = decodeEntities(source.slice(j + 1, valueEnd));
      j = valueEnd + 1;
    }
    const frame: Frame = { tag, attributes, children: [], text: '' };
    if (selfClosing) {
      top.children.push(frame);
    } else {
      stack.push(frame);
    }
    i = j;
  }
  if (stack.length !== 1) throw new Error('unclosed XML element');
  return root.children[0] ?? { tag: '#empty', attributes: {}, children: [], text: '' };
}
