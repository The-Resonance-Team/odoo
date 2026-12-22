/**
 * Minimal XML reader for the pinned l10n_rs data file: elements, attributes,
 * text and nested records. It does not validate a DTD and does not preserve
 * insignificant whitespace outside text nodes; the RS file has no comments,
 * CDATA or mixed content that would need more.
 */
export interface XmlNode {
  readonly name: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlNode[];
  readonly text: string;
}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body: string) => {
    if (body.startsWith('#x')) return String.fromCodePoint(Number.parseInt(body.slice(2), 16));
    if (body.startsWith('#')) return String.fromCodePoint(Number.parseInt(body.slice(1), 10));
    return ENTITIES[body] ?? whole;
  });
}

export function parseXml(source: string): XmlNode {
  let i = 0;
  const n = source.length;

  const skipProlog = (): void => {
    for (;;) {
      while (i < n && /\s/.test(source[i] as string)) i += 1;
      if (source.startsWith('<?', i)) {
        i = source.indexOf('?>', i) + 2;
        continue;
      }
      if (source.startsWith('<!--', i)) {
        i = source.indexOf('-->', i) + 3;
        continue;
      }
      if (source.startsWith('<!', i)) {
        i = source.indexOf('>', i) + 1;
        continue;
      }
      return;
    }
  };

  const parseElement = (): XmlNode => {
    if (source[i] !== '<') throw new Error(`expected '<' at offset ${i}`);
    i += 1;
    const nameStart = i;
    while (i < n && !/[\s/>]/.test(source[i] as string)) i += 1;
    const name = source.slice(nameStart, i);
    const attrs: Record<string, string> = {};
    for (;;) {
      while (i < n && /\s/.test(source[i] as string)) i += 1;
      if (source.startsWith('/>', i)) {
        i += 2;
        return { name, attrs, children: [], text: '' };
      }
      if (source[i] === '>') {
        i += 1;
        break;
      }
      const attrStart = i;
      while (i < n && !/[\s=]/.test(source[i] as string)) i += 1;
      const attrName = source.slice(attrStart, i);
      while (i < n && /\s/.test(source[i] as string)) i += 1;
      if (source[i] !== '=') throw new Error(`attribute ${attrName} of ${name} has no value`);
      i += 1;
      while (i < n && /\s/.test(source[i] as string)) i += 1;
      const quote = source[i];
      if (quote !== '"' && quote !== "'") throw new Error(`unquoted attribute ${attrName}`);
      i += 1;
      const valueStart = i;
      while (i < n && source[i] !== quote) i += 1;
      attrs[attrName] = decodeEntities(source.slice(valueStart, i));
      i += 1;
    }
    const children: XmlNode[] = [];
    let text = '';
    for (;;) {
      if (i >= n) throw new Error(`unclosed element ${name}`);
      if (source.startsWith('</', i)) {
        i = source.indexOf('>', i) + 1;
        return { name, attrs, children, text };
      }
      if (source.startsWith('<!--', i)) {
        i = source.indexOf('-->', i) + 3;
        continue;
      }
      if (source[i] === '<') {
        children.push(parseElement());
        continue;
      }
      const textStart = i;
      while (i < n && source[i] !== '<') i += 1;
      text += decodeEntities(source.slice(textStart, i));
    }
  };

  skipProlog();
  return parseElement();
}

/** Every descendant record element of the given model, in document order. */
export function recordsOf(node: XmlNode, model: string): readonly XmlNode[] {
  const out: XmlNode[] = [];
  const visit = (current: XmlNode): void => {
    if (current.name === 'record' && current.attrs.model === model) out.push(current);
    for (const child of current.children) visit(child);
  };
  visit(node);
  return out;
}

export function fieldOf(record: XmlNode, name: string): XmlNode | undefined {
  return record.children.find((child) => child.name === 'field' && child.attrs.name === name);
}

export function recordChildren(field: XmlNode | undefined): readonly XmlNode[] {
  if (!field) return [];
  return field.children.filter((child) => child.name === 'record');
}

/** Scalar field text, trimmed (no RS value is whitespace-significant). */
export function fieldText(record: XmlNode, name: string): string | null {
  const field = fieldOf(record, name);
  if (!field) return null;
  const value = field.text.trim();
  return value === '' ? null : value;
}

/** A ref field's xmlid, or null when the field is absent or empty. */
export function fieldRef(record: XmlNode, name: string): string | null {
  const field = fieldOf(record, name);
  const ref = field?.attrs.ref;
  return ref ? ref : null;
}

/** An eval field's literal, or null when absent (only True appears in the RS file). */
export function fieldEval(record: XmlNode, name: string): boolean | null {
  const field = fieldOf(record, name);
  if (!field) return null;
  if (field.attrs.eval === 'True') return true;
  if (field.attrs.eval === 'False') return false;
  return null;
}
