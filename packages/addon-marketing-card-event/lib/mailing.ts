// Pure ports of Odoo 20 marketing_card_event's mailing.mailing extensions.
// Source: odoo-old/addons/marketing_card_event/models/mailing_mailing.py
//   _get_mailing_domain_event_id :46-60
//   _compute_mailing_domain      :12-44 (override)
// The ORM, field storage, model access and default domains stay with the
// caller. Domains use Odoo's prefix (Polish) notation; AND is serialized
// explicitly, matching Odoo's Domain repr.

import type { Domain as MailDomain } from '@odoo/addon-mail';

export type Domain = MailDomain;
export type DomainLeaf = readonly [field: string | number, operator: string, value: unknown];

// ---------- Domain tree helpers ----------

type Node =
  | { kind: 'leaf'; field: string | number; op: string; value: unknown }
  | { kind: 'and'; children: Node[] }
  | { kind: 'or'; children: Node[] }
  | { kind: 'not'; child: Node }
  | { kind: 'true' }
  | { kind: 'false' };

function isLeaf(value: unknown): value is DomainLeaf {
  return Array.isArray(value) && value.length === 3 && !isOperator(value[0]);
}

function isOperator(value: unknown): value is '&' | '|' | '!' {
  return value === '&' || value === '|' || value === '!';
}

function parseDomain(input: readonly unknown[]): Node {
  // Replicates odoo.orm.domains.Domain.__new__ list parsing.
  const stack: Node[] = [];
  for (let i = input.length - 1; i >= 0; i -= 1) {
    const item = input[i];
    if (isLeaf(item)) {
      stack.push({ kind: 'leaf', field: item[0], op: item[1], value: item[2] });
    } else if (item === '&') {
      const right = stack.pop();
      const left = stack.pop();
      if (!left || !right) continue;
      stack.push({ kind: 'and', children: [left, right] });
    } else if (item === '|') {
      const right = stack.pop();
      const left = stack.pop();
      if (!left || !right) continue;
      stack.push({ kind: 'or', children: [left, right] });
    } else if (item === '!') {
      const child = stack.pop();
      if (child) stack.push({ kind: 'not', child });
    } else if (Array.isArray(item)) {
      stack.push(parseDomain(item));
    } else if (item === true || (Array.isArray(item) && item.length === 0)) {
      stack.push({ kind: 'true' });
    } else if (item === false) {
      stack.push({ kind: 'false' });
    }
  }
  if (stack.length === 0) return { kind: 'true' };
  if (stack.length === 1) return stack[0];
  return { kind: 'and', children: stack.reverse() };
}

function optimizeLeaf(leaf: { field: string | number; op: string; value: unknown }): {
  field: string | number;
  op: string;
  value: unknown;
} {
  const { field, op, value } = leaf;
  if (op === '=') {
    if (Array.isArray(value)) {
      return { field, op: 'in', value };
    }
    return { field, op: 'in', value: [value] };
  }
  if (op === '!=') {
    if (Array.isArray(value)) {
      return { field, op: 'not in', value };
    }
    return { field, op: 'not in', value: [value] };
  }
  if (op === 'in' || op === 'not in') {
    if (!Array.isArray(value)) {
      return { field, op, value: [value] };
    }
  }
  return { field, op, value };
}

function optimizeNode(node: Node): Node {
  switch (node.kind) {
    case 'leaf':
      return { kind: 'leaf', ...optimizeLeaf(node) };
    case 'and':
      return { kind: 'and', children: node.children.map(optimizeNode) };
    case 'or':
      return { kind: 'or', children: node.children.map(optimizeNode) };
    case 'not':
      return { kind: 'not', child: optimizeNode(node.child) };
    default:
      return node;
  }
}

function mapLeaves(
  node: Node,
  mapper: (leaf: { field: string | number; op: string; value: unknown }) => Node,
): Node {
  switch (node.kind) {
    case 'leaf':
      return mapper(node);
    case 'and':
      return { kind: 'and', children: node.children.map((child) => mapLeaves(child, mapper)) };
    case 'or':
      return { kind: 'or', children: node.children.map((child) => mapLeaves(child, mapper)) };
    case 'not':
      return { kind: 'not', child: mapLeaves(node.child, mapper) };
    default:
      return node;
  }
}

function containsField(node: Node, field: string): boolean {
  switch (node.kind) {
    case 'leaf':
      return node.field === field;
    case 'and':
    case 'or':
      return node.children.some((child) => containsField(child, field));
    case 'not':
      return containsField(node.child, field);
    default:
      return false;
  }
}

function serializeNode(node: Node): unknown[] {
  switch (node.kind) {
    case 'leaf':
      return [[node.field, node.op, node.value]];
    case 'and': {
      if (node.children.length === 0) return [];
      if (node.children.length === 1) return serializeNode(node.children[0]);
      const out: unknown[] = [];
      for (let i = 0; i < node.children.length - 1; i += 1) out.push('&');
      for (const child of node.children) out.push(...serializeNode(child));
      return out;
    }
    case 'or': {
      if (node.children.length === 0) return [];
      if (node.children.length === 1) return serializeNode(node.children[0]);
      const out: unknown[] = [];
      for (let i = 0; i < node.children.length - 1; i += 1) out.push('|');
      for (const child of node.children) out.push(...serializeNode(child));
      return out;
    }
    case 'not':
      return ['!', ...serializeNode(node.child)];
    case 'true':
      return [];
    case 'false':
      return [[0, '=', 1]]; // not exact; unused
  }
}

function andNodes(left: Node, right: Node): Node {
  return { kind: 'and', children: [left, right] };
}

// ---------- Public helpers ----------

/**
 * `_get_mailing_domain_event_id` (mailing_mailing.py:46-60): extracts the
 * event id restricted by an `event_id` condition. Only explicit `=` on a
 * single integer or `in` on a single-element list are supported.
 */
export function getMailingDomainEventId(domain: Domain): number | bigint | null {
  const tree = parseDomain(domain as readonly unknown[]);
  const leaves: { field: string | number; op: string; value: unknown }[] = [];
  const collect = (node: Node) => {
    if (node.kind === 'leaf') leaves.push(node);
    else if (node.kind === 'and' || node.kind === 'or') node.children.forEach(collect);
    else if (node.kind === 'not') collect(node.child);
  };
  collect(tree);
  for (const leaf of leaves) {
    if (leaf.field !== 'event_id') continue;
    if (leaf.op === '=' && (typeof leaf.value === 'number' || typeof leaf.value === 'bigint')) {
      return leaf.value as number | bigint;
    }
    if (
      leaf.op === 'in' &&
      Array.isArray(leaf.value) &&
      leaf.value.length === 1 &&
      (typeof leaf.value[0] === 'number' || typeof leaf.value[0] === 'bigint')
    ) {
      return leaf.value[0] as number | bigint;
    }
  }
  return null;
}

/**
 * Core transformation of `_compute_mailing_domain` (mailing_mailing.py:34-44)
 * once the event id is known and the mailing is a card-event mailing.
 */
export function transformMailingDomain(baseDomain: Domain, eventId: number | bigint): Domain {
  const baseTree = parseDomain(baseDomain as readonly unknown[]);
  const hasEventId = containsField(baseTree, 'event_id');
  if (!hasEventId) {
    const eventLeaf: Node = { kind: 'leaf', field: 'event_id', op: '=', value: eventId };
    return serializeNode(andNodes(eventLeaf, baseTree)) as Domain;
  }
  // optimize -> map -> optimize
  let optimized = optimizeNode(baseTree);
  let mapped = mapLeaves(optimized, (leaf) => {
    if (leaf.field === 'event_id' && leaf.op === 'in') {
      return { kind: 'leaf', field: 'event_id', op: '=', value: eventId };
    }
    return { kind: 'leaf', field: leaf.field, op: leaf.op, value: leaf.value };
  });
  let final = optimizeNode(mapped);
  return serializeNode(final) as Domain;
}
