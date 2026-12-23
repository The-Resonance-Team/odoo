// A small XPath/ElementPath selector over XmlElement.
//
// The Odoo helpers this port serves use lxml's full XPath engine through
// ETXPath (ir_ui_view.locate_node) and ElementPath (etree.find). This module
// supports only the expressions those helpers actually evaluate in
// l10n_account_edi_ubl_cii_tests:
//   - a context start "." or the document root, with "/" or "//" separators
//   - "*", "{*}Name" and "*[local-name()='Name']" name tests
//   - positional predicates "[n]" and "[local-name()='Name']", applied in order
//     per context node
// Anything else is rejected with XmlPathError instead of being guessed.

import type { XmlElement } from './xml';
import { localName } from './xml-tree';

export class XmlPathError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'XmlPathError';
  }
}

type Predicate =
  | { readonly kind: 'localName'; readonly value: string }
  | { readonly kind: 'index'; readonly value: number };

interface PathStep {
  readonly descendant: boolean;
  /** null matches any local name. */
  readonly localName: string | null;
  readonly predicates: readonly Predicate[];
}

/**
 * Select the elements matching an expression, in document order.
 * The context node is the root; Odoo passes a single element tree.
 */
export function selectXmlNodes(root: XmlElement, expression: string): XmlElement[] {
  const steps = parsePath(expression);
  let current: XmlElement[] = [root];
  for (const step of steps) {
    const contexts = step.descendant ? descendantsOrSelf(current) : current;
    const selected: XmlElement[] = [];
    for (const context of contexts) {
      let matches = context.children.filter(
        (child) => step.localName === null || localName(child.tag) === step.localName,
      );
      for (const predicate of step.predicates) {
        if (predicate.kind === 'localName') {
          matches = matches.filter((match) => localName(match.tag) === predicate.value);
        } else {
          const match = matches[predicate.value - 1];
          matches = match ? [match] : [];
        }
      }
      selected.push(...matches);
    }
    current = dedupe(selected);
  }
  return current;
}

function parsePath(expression: string): PathStep[] {
  let rest = expression.trim();
  if (rest.startsWith('.')) {
    rest = rest.slice(1);
  }
  if (!rest.startsWith('/')) {
    // ElementPath expressions are relative to the context node: a bare step
    // is a child step, like tree.find('{*}CustomizationID') in Odoo.
    rest = `/${rest}`;
  }
  const steps: PathStep[] = [];
  while (rest.length > 0) {
    let descendant = false;
    if (rest.startsWith('//')) {
      descendant = true;
      rest = rest.slice(2);
    } else if (rest.startsWith('/')) {
      rest = rest.slice(1);
    } else {
      throw new XmlPathError(`Unsupported xpath expression "${expression}"`);
    }
    const { stepText, remainder } = splitStep(rest);
    steps.push(parseStep(stepText, descendant, expression));
    rest = remainder;
  }
  if (steps.length === 0) {
    throw new XmlPathError(`Unsupported xpath expression "${expression}"`);
  }
  return steps;
}

function splitStep(input: string): { stepText: string; remainder: string } {
  let depth = 0;
  let quote: string | null = null;
  for (let position = 0; position < input.length; position += 1) {
    const character = input[position];
    if (quote) {
      if (character === quote) {
        quote = null;
      }
    } else if (character === "'" || character === '"') {
      quote = character;
    } else if (character === '[') {
      depth += 1;
    } else if (character === ']') {
      depth -= 1;
    } else if (character === '/' && depth === 0) {
      return { stepText: input.slice(0, position), remainder: input.slice(position) };
    }
  }
  return { stepText: input, remainder: '' };
}

function parseStep(stepText: string, descendant: boolean, expression: string): PathStep {
  let nameText = stepText;
  let predicateText = '';
  const bracket = stepText.indexOf('[');
  if (bracket !== -1) {
    nameText = stepText.slice(0, bracket);
    predicateText = stepText.slice(bracket);
  }
  let localNameTest: string | null = null;
  if (nameText !== '*') {
    if (!nameText.startsWith('{*}') || nameText.length <= 3) {
      throw new XmlPathError(`Unsupported xpath step "${nameText}" in "${expression}"`);
    }
    localNameTest = nameText.slice(3);
  }
  const predicates: Predicate[] = [];
  const predicatePattern = /\[([^\]]+)\]/g;
  let match: RegExpExecArray | null;
  while ((match = predicatePattern.exec(predicateText)) !== null) {
    const body = (match[1] ?? '').trim();
    const localNamePredicate = /^local-name\(\)\s*=\s*'([^']+)'$/.exec(body);
    if (localNamePredicate) {
      predicates.push({ kind: 'localName', value: localNamePredicate[1] ?? '' });
    } else if (/^\d+$/.test(body)) {
      predicates.push({ kind: 'index', value: Number.parseInt(body, 10) });
    } else {
      throw new XmlPathError(`Unsupported xpath predicate "[${body}]" in "${expression}"`);
    }
  }
  return { descendant, localName: localNameTest, predicates };
}

function descendantsOrSelf(nodes: readonly XmlElement[]): XmlElement[] {
  const result: XmlElement[] = [];
  const visit = (node: XmlElement): void => {
    result.push(node);
    for (const child of node.children) {
      visit(child);
    }
  };
  for (const node of nodes) {
    visit(node);
  }
  return result;
}

function dedupe(nodes: readonly XmlElement[]): XmlElement[] {
  const seen = new Set<XmlElement>();
  const result: XmlElement[] = [];
  for (const node of nodes) {
    if (!seen.has(node)) {
      seen.add(node);
      result.push(node);
    }
  }
  return result;
}
