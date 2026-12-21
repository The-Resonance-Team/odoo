import type { XmlNode } from './xml';

/** Field accessors for the Odoo record subset used by the BAS XML files. */

export function field(node: XmlNode, name: string): XmlNode | null {
  return node.children.find((child) => child.tag === 'field' && child.attrs.name === name) ?? null;
}

export function fieldText(node: XmlNode, name: string): string {
  return field(node, name)?.text ?? '';
}

export function fieldRef(node: XmlNode, name: string): string | null {
  return field(node, name)?.attrs.ref ?? null;
}

export function fieldEval(node: XmlNode, name: string): boolean | null {
  const nodeField = field(node, name);
  if (!nodeField) return null;
  const raw = nodeField.attrs.eval ?? nodeField.text;
  if (raw === 'True' || raw === '1') return true;
  if (raw === 'False' || raw === '0') return false;
  return null;
}

/** Whitespace-normalized field text, or null when absent/empty. */
export function normalized(node: XmlNode, name: string): string | null {
  const text = fieldText(node, name);
  if (!text) return null;
  return text.replace(/\s+/g, ' ').trim();
}
