/** Minimal XML tree reader for the declarative Odoo data files (records and fields only). */
export interface XmlElement {
  readonly tag: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly (XmlElement | string)[];
}

interface MutableElement {
  tag: string;
  attrs: Record<string, string>;
  children: (MutableElement | string)[];
}

const TAG = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[\w.:-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
const ATTR = /([\w.:-]+)\s*=\s*"([^"]*)"/g;

function attrsOf(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of source.matchAll(ATTR)) {
    attrs[match[1] as string] = match[2] as string;
  }
  return attrs;
}

export function parseXml(text: string): XmlElement {
  const clean = text.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, '');
  const root: MutableElement = { tag: '#document', attrs: {}, children: [] };
  const stack: MutableElement[] = [root];
  let last = 0;
  for (const match of clean.matchAll(TAG)) {
    const index = match.index ?? 0;
    const between = clean.slice(last, index);
    const parent = stack[stack.length - 1] as MutableElement;
    if (between.trim()) parent.children.push(between.trim());
    last = index + match[0].length;
    if (match[1] === '/') {
      if (stack.length === 1) throw new Error('unbalanced XML: unexpected closing tag');
      stack.pop();
      continue;
    }
    const el: MutableElement = {
      tag: match[2] as string,
      attrs: attrsOf(match[3] ?? ''),
      children: [],
    };
    parent.children.push(el);
    if (match[4] !== '/') stack.push(el);
  }
  if (stack.length !== 1) throw new Error('unbalanced XML: unclosed element');
  return root;
}

export function childElements(el: XmlElement | string | undefined, tag?: string): XmlElement[] {
  if (!el || typeof el === 'string') return [];
  return el.children.filter(
    (c): c is XmlElement => typeof c !== 'string' && (tag === undefined || c.tag === tag),
  );
}

export function textOf(el: XmlElement | string | undefined): string {
  if (el === undefined) return '';
  if (typeof el === 'string') return el;
  return el.children
    .map((c) => (typeof c === 'string' ? c : textOf(c)))
    .join('')
    .trim();
}

/** Value of a <field name="..."/> inside a <record>: text content, or the ref/eval/type attribute. */
export function fieldOf(record: XmlElement, name: string): string | null {
  for (const field of childElements(record, 'field')) {
    if (field.attrs.name !== name) continue;
    if (field.attrs.ref !== undefined) return field.attrs.ref;
    if (field.attrs.eval !== undefined) return field.attrs.eval;
    if (field.attrs.type !== undefined) return field.attrs.type;
    return textOf(field);
  }
  return null;
}

export function fieldElement(record: XmlElement, name: string): XmlElement | null {
  return childElements(record, 'field').find((f) => f.attrs.name === name) ?? null;
}

export function records(el: XmlElement): XmlElement[] {
  return childElements(el, 'record');
}

/** Every <record> under the document root, in document order (walks <odoo>/<data>). */
export function allRecords(el: XmlElement): XmlElement[] {
  const out: XmlElement[] = [];
  const walk = (node: XmlElement): void => {
    if (node.tag === 'record') {
      out.push(node);
      return;
    }
    for (const child of node.children) {
      if (typeof child !== 'string') walk(child);
    }
  };
  walk(el);
  return out;
}

/** The <field> values of one <record> as name -> text/ref/eval/type. */
export function fieldsOf(record: XmlElement): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of childElements(record, 'field')) {
    const name = field.attrs.name;
    if (!name) continue;
    out[name] = field.attrs.ref ?? field.attrs.eval ?? field.attrs.type ?? textOf(field);
  }
  return out;
}
