// Port of the xpath-based fixture patching of Odoo 20's account tests:
// odoo-old/odoo/tools/template_inheritance.py
//   locate_node                :71-107
//   apply_inheritance_specs   :109-346
// as called by odoo-old/addons/account/tests/common.py with_applied_xpath
// :1633-1643.
//
// Only the two positions this addon uses are ported: "replace" (outer mode)
// and "attributes". "inside", "after", "before", "move" and inner mode are
// rejected rather than guessed. The xpath expressions themselves go through
// xml-path.ts, a documented subset of lxml's ETXPath.

import type { XmlElement } from './xml';
import { parseXml } from './xml';
import { cloneXml } from './xml-tree';
import { selectXmlNodes } from './xml-path';

export interface XpathSpec {
  readonly expr: string;
  readonly position: string;
  readonly content: readonly XmlElement[];
}

export type ApplyXpathResult =
  | { readonly ok: true; readonly tree: XmlElement }
  | { readonly ok: false; readonly message: string };

/**
 * Parse Odoo's xpaths string: a sequence of <xpath expr="..." position="...">
 * elements, wrapped in <data> by with_applied_xpath.
 */
export function parseXpathSpecs(specs: string): XpathSpec[] {
  const wrapper = parseXml(`<data>${specs}</data>`);
  return wrapper.children.map((child) => {
    if (child.tag !== 'xpath') {
      throw new Error(`Expected an <xpath> element, got <${child.tag}>`);
    }
    return {
      expr: child.attrib.expr ?? '',
      position: child.attrib.position ?? 'inside',
      content: child.children,
    };
  });
}

/**
 * Apply the specs to a copy of the tree, in order. Odoo mutates the tree and
 * raises on a spec that cannot be located; the port returns a copy and a
 * message instead.
 */
export function applyXpathSpecs(tree: XmlElement, specs: readonly XpathSpec[]): ApplyXpathResult {
  let current = cloneXml(tree);
  for (const spec of specs) {
    const selected = selectXmlNodes(current, spec.expr);
    const node = selected[0];
    if (!node) {
      return { ok: false, message: `Element "${spec.expr}" cannot be located in parent view` };
    }
    if (spec.position === 'replace') {
      const contents = spec.content.map((content) => cloneXml(content));
      const parent = node.parent;
      if (!parent) {
        const replacement = contents[0];
        if (!replacement) {
          return { ok: false, message: `No replacement content for "${spec.expr}"` };
        }
        replacement.parent = null;
        current = replacement;
      } else {
        const index = parent.children.indexOf(node);
        for (const content of contents) {
          content.parent = parent;
        }
        parent.children.splice(index, 1, ...contents);
        node.parent = null;
      }
    } else if (spec.position === 'attributes') {
      for (const attribute of spec.content) {
        if (attribute.tag !== 'attribute') {
          return { ok: false, message: `Expected an <attribute> element, got <${attribute.tag}>` };
        }
        if (attribute.attrib.add || attribute.attrib.remove || attribute.attrib.separator) {
          return {
            ok: false,
            message: 'The add/remove/separator attribute branches are not ported',
          };
        }
        const name = attribute.attrib.name ?? '';
        const value = attribute.text ?? '';
        if (value) {
          node.attrib[name] = value;
        } else {
          delete node.attrib[name];
        }
      }
    } else {
      return { ok: false, message: `The position "${spec.position}" is not ported` };
    }
  }
  return { ok: true, tree: current };
}
