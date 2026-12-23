// Port of the XML tree comparison of Odoo 20's account test common:
// odoo-old/addons/account/tests/common.py
//   _turn_node_as_dict_hierarchy :1545-1567
//   assertXmlTreeEqual          :1572-1631
//
// Odoo raises on the first difference; the port collects every difference
// instead, so a caller sees the whole report. A node whose expected text is
// "___ignore___" is skipped entirely, and attributes expected as
// "___ignore___" accept any actual value, exactly like Odoo.

import type { XmlElement } from './xml';
import { localName } from './xml-tree';

export interface XmlMismatch {
  /** Slash-separated local names from the root, like Odoo's full_path. */
  readonly path: string;
  readonly message: string;
}

interface NodeHierarchy {
  readonly tag: string;
  readonly fullPath: string;
  readonly text: string;
  readonly attrib: Record<string, string>;
  readonly children: NodeHierarchy[];
}

export function compareXmlTrees(actual: XmlElement, expected: XmlElement): XmlMismatch[] {
  const mismatches: XmlMismatch[] = [];
  compareNodes(toHierarchy(actual), toHierarchy(expected), mismatches);
  return mismatches;
}

function toHierarchy(node: XmlElement, path = ''): NodeHierarchy {
  const fullPath = `${path}/${localName(node.tag)}`;
  return {
    tag: node.tag,
    fullPath,
    text: (node.text ?? '').trim(),
    attrib: { ...node.attrib },
    children: node.children.map((child) => toHierarchy(child, fullPath)),
  };
}

function compareNodes(
  actual: NodeHierarchy,
  expected: NodeHierarchy,
  mismatches: XmlMismatch[],
): void {
  if (expected.text === '___ignore___') {
    return;
  }
  if (actual.tag !== expected.tag) {
    mismatches.push({
      path: actual.fullPath,
      message: `Element tag is different for node ${actual.fullPath}: ${actual.tag} != ${expected.tag}`,
    });
    return;
  }
  for (const [key, value] of Object.entries(expected.attrib)) {
    if (value === '___ignore___') {
      actual.attrib[key] = '___ignore___';
    }
  }
  if (!sameRecord(actual.attrib, expected.attrib)) {
    mismatches.push({
      path: actual.fullPath,
      message: `Element attributes are different for node ${actual.fullPath}`,
    });
  }
  if (expected.text !== '___ignore___' && actual.text !== expected.text) {
    mismatches.push({
      path: actual.fullPath,
      message: `Element text are different for node ${actual.fullPath}`,
    });
  }
  const childTags = actual.children.map((child) => child.tag);
  const expectedChildTags = expected.children.map((child) => child.tag);
  if (!sameList(childTags, expectedChildTags)) {
    mismatches.push({
      path: actual.fullPath,
      message: `Number of children elements for node ${actual.fullPath} is different: expected [${expectedChildTags.join(', ')}], got [${childTags.join(', ')}]`,
    });
    return;
  }
  for (const [index, child] of actual.children.entries()) {
    const expectedChild = expected.children[index];
    if (expectedChild) {
      compareNodes(child, expectedChild, mismatches);
    }
  }
}

function sameRecord(left: Record<string, string>, right: Record<string, string>): boolean {
  const leftKeys = Object.keys(left).sort();
  const rightKeys = Object.keys(right).sort();
  return sameList(leftKeys, rightKeys) && leftKeys.every((key) => left[key] === right[key]);
}

function sameList(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
