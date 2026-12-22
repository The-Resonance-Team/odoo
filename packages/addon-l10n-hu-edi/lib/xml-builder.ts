// Minimal XML tree and serializer used by the NAV invoice payload port.
// It reproduces the QWeb output rules of Odoo 20
// (odoo-old/odoo/addons/base/models/ir_qweb.py:2459-2599): a `t-out` value of
// None or False drops the element, an empty string keeps an empty element.

export interface XmlElement {
  readonly tag: string;
  readonly attrs?: Readonly<Record<string, string>>;
  readonly children?: readonly XmlElement[];
  readonly text?: string;
}

/** An element whose content is the given text (kept even when empty). */
export function xmlText(
  tag: string,
  value: string | number | boolean | null | undefined,
): XmlElement | null {
  if (value === null || value === undefined || value === false) return null;
  return { tag, text: String(value) };
}

/** An element with child elements (null children are dropped). */
export function xmlElement(
  tag: string,
  children: readonly (XmlElement | null | undefined | false)[] = [],
  attrs?: Readonly<Record<string, string>>,
): XmlElement {
  return { tag, attrs, children: children.filter((child): child is XmlElement => Boolean(child)) };
}

export function compact(nodes: readonly (XmlElement | null | undefined | false)[]): XmlElement[] {
  return nodes.filter((node): node is XmlElement => Boolean(node));
}

function escapeText(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function escapeAttr(value: string): string {
  return escapeText(value).replaceAll('"', '&quot;');
}

export function serializeXml(node: XmlElement, depth = 0): string {
  const attrs = Object.entries(node.attrs ?? {})
    .map(([key, value]) => ` ${key}="${escapeAttr(value)}"`)
    .join('');
  const indent = '  '.repeat(depth);
  if (node.children && node.children.length) {
    const inner = node.children.map((child) => serializeXml(child, depth + 1)).join('\n');
    return `${indent}<${node.tag}${attrs}>\n${inner}\n${indent}</${node.tag}>`;
  }
  if (node.text !== undefined) {
    return `${indent}<${node.tag}${attrs}>${escapeText(node.text)}</${node.tag}>`;
  }
  return `${indent}<${node.tag}${attrs}/>`;
}
