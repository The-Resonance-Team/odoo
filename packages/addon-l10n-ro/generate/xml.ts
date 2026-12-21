/**
 * Minimal XML reader for the pinned Odoo data files (no attributes are
 * namespaced, no CDATA is used, and text never mixes with child elements).
 */
export interface XmlElement {
  tag: string;
  attrs: Record<string, string>;
  children: XmlElement[];
  text: string;
}

const TOKEN =
  /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<\/\s*([^\s>]+)\s*>|<\s*([^\s/>]+)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*(\/?)>|([^<]+)/g;

function parseAttrs(source: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g;
  for (const match of source.matchAll(re)) {
    const name = match[1] as string;
    attrs[name] = match[2] ?? match[3] ?? '';
  }
  return attrs;
}

export function parseXml(source: string): XmlElement {
  const root: XmlElement = { tag: '#document', attrs: {}, children: [], text: '' };
  const stack: XmlElement[] = [root];
  for (const match of source.matchAll(TOKEN)) {
    const [, cdata, closeTag, openTag, attrText, selfClosing, text] = match;
    const top = stack[stack.length - 1] as XmlElement;
    if (cdata !== undefined) {
      top.text += cdata;
    } else if (closeTag !== undefined) {
      if (stack.length === 1) throw new Error(`unexpected closing tag </${closeTag}>`);
      stack.pop();
    } else if (openTag !== undefined) {
      const element: XmlElement = {
        tag: openTag,
        attrs: parseAttrs(attrText ?? ''),
        children: [],
        text: '',
      };
      top.children.push(element);
      if (selfClosing !== '/') stack.push(element);
    } else if (text !== undefined) {
      top.text += text;
    }
  }
  if (stack.length !== 1) throw new Error('unclosed XML element');
  return root;
}

export function elements(parent: XmlElement): XmlElement[] {
  return parent.children;
}

export function records(parent: XmlElement): XmlElement[] {
  return parent.children.filter((child) => child.tag === 'record');
}

export function field(element: XmlElement, name: string): XmlElement | undefined {
  return element.children.find((child) => child.tag === 'field' && child.attrs['name'] === name);
}

export function fieldText(element: XmlElement, name: string): string | null {
  const found = field(element, name);
  return found ? found.text.trim() : null;
}

/** Value of a field: verbatim text, or the subset of Python literals used by eval attributes. */
export function fieldValue(element: XmlElement, name: string): string | boolean | number | null {
  const found = field(element, name);
  if (!found) return null;
  const evalText = found.attrs['eval'];
  if (evalText === undefined) return found.text.trim();
  const trimmed = evalText.trim();
  if (trimmed === 'True') return true;
  if (trimmed === 'False') return false;
  if (/^-?\d+$/.test(trimmed)) return Number(trimmed);
  throw new Error(`unsupported eval expression: ${evalText}`);
}
