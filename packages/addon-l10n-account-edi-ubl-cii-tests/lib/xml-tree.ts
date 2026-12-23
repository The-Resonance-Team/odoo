// Tree helpers over XmlElement: lxml-style names, deep copies, parent-aware
// removal, lookups and a normalized serializer.

import type { XmlElement } from './xml';

/** The local name of an lxml-style tag. */
export function localName(tag: string): string {
  const closing = tag.lastIndexOf('}');
  return closing === -1 ? tag : tag.slice(closing + 1);
}

/** The namespace URI of an lxml-style tag, or null when it has none. */
export function namespaceUri(tag: string): string | null {
  if (!tag.startsWith('{')) {
    return null;
  }
  const closing = tag.indexOf('}');
  return closing === -1 ? null : tag.slice(1, closing);
}

/** Deep-copy an element subtree (parent links point inside the copy). */
export function cloneXml(node: XmlElement): XmlElement {
  const copy: XmlElement = {
    tag: node.tag,
    attrib: { ...node.attrib },
    text: node.text,
    tail: node.tail,
    children: [],
    parent: null,
  };
  for (const child of node.children) {
    const childCopy = cloneXml(child);
    childCopy.parent = copy;
    copy.children.push(childCopy);
  }
  return copy;
}

/** Remove a node from its parent, like lxml's parent.remove(node). */
export function removeXmlNode(node: XmlElement): void {
  const parent = node.parent;
  if (!parent) {
    return;
  }
  const index = parent.children.indexOf(node);
  if (index !== -1) {
    parent.children.splice(index, 1);
  }
  node.parent = null;
}

/** All descendant elements with the given local name, in document order. */
export function findAllByLocalName(node: XmlElement, name: string): XmlElement[] {
  const found: XmlElement[] = [];
  const visit = (current: XmlElement): void => {
    for (const child of current.children) {
      if (localName(child.tag) === name) {
        found.push(child);
      }
      visit(child);
    }
  };
  visit(node);
  return found;
}

/** The first direct child with the given local name, or null. */
export function findChildByLocalName(node: XmlElement, name: string): XmlElement | null {
  return node.children.find((child) => localName(child.tag) === name) ?? null;
}

/** The stripped text of the first direct child with the given local name. */
export function findChildText(node: XmlElement, name: string): string | null {
  const child = findChildByLocalName(node, name);
  return child ? (child.text ?? '').trim() : null;
}

/** Serialize a subtree as a normalized XML document. */
export function serializeXml(root: XmlElement): string {
  const prefixes = new Map<string, string>();
  const collect = (node: XmlElement): void => {
    const uri = namespaceUri(node.tag);
    if (uri !== null && !prefixes.has(uri)) {
      prefixes.set(uri, `ns${prefixes.size}`);
    }
    for (const key of Object.keys(node.attrib)) {
      const attributeUri = namespaceUri(key);
      if (attributeUri !== null && !prefixes.has(attributeUri)) {
        prefixes.set(attributeUri, `ns${prefixes.size}`);
      }
    }
    for (const child of node.children) {
      collect(child);
    }
  };
  collect(root);
  const qualifiedName = (tag: string): string => {
    const uri = namespaceUri(tag);
    if (uri === null) {
      return tag;
    }
    return `${prefixes.get(uri) ?? 'ns0'}:${localName(tag)}`;
  };
  const declarations = [...prefixes]
    .map(([uri, prefix]) => ` xmlns:${prefix}="${escapeAttribute(uri)}"`)
    .join('');
  const write = (node: XmlElement, isRoot: boolean): string => {
    const attributes = Object.entries(node.attrib)
      .map(([key, value]) => ` ${qualifiedName(key)}="${escapeAttribute(value)}"`)
      .join('');
    const opening = `<${qualifiedName(node.tag)}${isRoot ? declarations : ''}${attributes}`;
    if (node.text === null && node.children.length === 0) {
      return `${opening}/>`;
    }
    const content = [
      node.text ? escapeText(node.text) : '',
      ...node.children.map(
        (child) => `${write(child, false)}${child.tail ? escapeText(child.tail) : ''}`,
      ),
    ].join('');
    return `${opening}>${content}</${qualifiedName(node.tag)}>`;
  };
  return write(root, true);
}

function escapeText(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function escapeAttribute(value: string): string {
  return escapeText(value).replaceAll('"', '&quot;');
}
