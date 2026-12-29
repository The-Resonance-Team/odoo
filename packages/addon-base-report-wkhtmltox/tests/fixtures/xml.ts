// Test fixture helper: a minimal XML reader/writer for the ported Odoo
// fixtures (elements, double-quoted attributes and text only).
import type { HtmlElement } from '../../index';

const ELEMENT_NAME = /^[A-Za-z_][\w.-]*/;
const ATTRIBUTE = /([A-Za-z_][\w.:-]*)\s*=\s*"([^"]*)"/y;

export function parseXml(source: string): HtmlElement {
  let index = 0;

  const skipWhitespace = (): void => {
    while (index < source.length && /\s/.test(source[index])) {
      index += 1;
    }
  };

  const parseElement = (): HtmlElement => {
    index += 1; // '<'
    const name = ELEMENT_NAME.exec(source.slice(index));
    if (!name) {
      throw new Error(`Expected an element name at ${index}`);
    }
    index += name[0].length;
    const attributes: Record<string, string> = {};
    for (;;) {
      skipWhitespace();
      if (source.startsWith('/>', index)) {
        index += 2;
        return { tag: name[0], attributes, text: '', children: [] };
      }
      if (source[index] === '>') {
        index += 1;
        break;
      }
      ATTRIBUTE.lastIndex = index;
      const attribute = ATTRIBUTE.exec(source);
      if (!attribute) {
        throw new Error(`Expected an attribute at ${index}`);
      }
      attributes[attribute[1]] = attribute[2];
      index = ATTRIBUTE.lastIndex;
    }
    let text = '';
    const children: HtmlElement[] = [];
    for (;;) {
      if (source.startsWith('</', index)) {
        index += 2;
        const close = ELEMENT_NAME.exec(source.slice(index));
        if (!close || close[0] !== name[0]) {
          throw new Error(`Mismatched closing tag at ${index}`);
        }
        index += close[0].length;
        skipWhitespace();
        if (source[index] !== '>') {
          throw new Error(`Expected '>' at ${index}`);
        }
        index += 1;
        return { tag: name[0], attributes, text, children };
      }
      if (source[index] === '<') {
        children.push(parseElement());
        continue;
      }
      const next = source.indexOf('<', index);
      const end = next === -1 ? source.length : next;
      text += source.slice(index, end);
      index = end;
    }
  };

  skipWhitespace();
  return parseElement();
}

export function serializeXml(element: HtmlElement): string {
  const attributes = Object.entries(element.attributes)
    .map(([name, value]) => ` ${name}="${value}"`)
    .join('');
  const children = element.children.map(serializeXml).join('');
  return `<${element.tag}${attributes}>${element.text}${children}</${element.tag}>`;
}

/** Odoo's `cleanup_string`: every whitespace run is dropped before comparing. */
export function stripWhitespace(value: string): string {
  return value.replace(/\s+/g, '');
}
