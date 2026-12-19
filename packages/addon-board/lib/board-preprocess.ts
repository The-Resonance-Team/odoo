// Port of the board view arch preprocessing.
// Source: odoo-old/addons/board/models/board.py:39-54
// (_arch_preprocessing), pinned Odoo 20 commit 67611077d3ee.

import {
  isXmlElement,
  parseXml,
  serializeXml,
  withAttribute,
  type XmlElement,
  type XmlNode,
} from './xml';

function removeUnauthorizedActions(element: XmlElement): XmlElement {
  const children: XmlNode[] = [];
  for (const child of element.children) {
    if (!isXmlElement(child)) {
      children.push(child);
      continue;
    }
    // Python truthiness: an empty invisible attribute keeps the action.
    if (child.tag === 'action' && child.attributes.invisible) {
      continue;
    }
    children.push(removeUnauthorizedActions(child));
  }
  return { ...element, children };
}

/**
 * `_arch_preprocessing` (board.py:39-54): force the `board` js class so the
 * web client builds a BoardView, and drop every `action` with a non-empty
 * `invisible` attribute, recursively. Odoo serializes with lxml
 * pretty_print; the tree here is serialized compactly, which only changes
 * whitespace.
 */
export function preprocessBoardArch(arch: string): string {
  const root = parseXml(arch);
  return serializeXml(removeUnauthorizedActions(withAttribute(root, 'js_class', 'board')));
}
