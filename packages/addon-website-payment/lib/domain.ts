// Odoo domains in prefix (Polish) notation.
// Source: odoo/orm/domains.py (pinned 67611077d3ee): the list parsing of
// `Domain.__new__` (:255-300) and `Domain.AND` with `DomainNary.apply`
// (:302-304, :615-639). The Domain shape follows packages/addon-mail.

/** One `[field, operator, value]` condition. */
export type DomainLeaf = readonly [field: string | number, operator: string, value: unknown];
/** An Odoo domain in prefix (Polish) notation. */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

type ParsedDomain =
  | { readonly kind: 'leaf'; readonly leaf: DomainLeaf }
  | {
      readonly kind: 'operator';
      readonly operator: '&' | '|' | '!';
      readonly children: readonly ParsedDomain[];
    };

/** `Domain(domain)`: parse a prefix list into its operator tree. */
function parseDomain(domain: Domain): ParsedDomain {
  const stack: ParsedDomain[] = [];
  for (const item of [...domain].reverse()) {
    if (item === '&' || item === '|') {
      const left = stack.pop();
      const right = stack.pop();
      if (!left || !right) throw new Error(`Malformed domain: ${JSON.stringify(domain)}`);
      stack.push({ kind: 'operator', operator: item, children: [left, right] });
    } else if (item === '!') {
      const child = stack.pop();
      if (!child) throw new Error(`Malformed domain: ${JSON.stringify(domain)}`);
      stack.push({ kind: 'operator', operator: '!', children: [child] });
    } else if (Array.isArray(item) && item.length === 3) {
      stack.push({ kind: 'leaf', leaf: item as DomainLeaf });
    } else {
      throw new Error(`Malformed domain: ${JSON.stringify(domain)}`);
    }
  }
  if (stack.length === 0) return { kind: 'operator', operator: '&', children: [] };
  if (stack.length === 1) return stack[0] as ParsedDomain;
  // Consecutive conditions are implicitly ANDed, keeping their order.
  return { kind: 'operator', operator: '&', children: [...stack].reverse() };
}

/** Serialize a tree back to Odoo's prefix notation. */
function serializeDomain(node: ParsedDomain): Domain {
  if (node.kind === 'leaf') return [node.leaf];
  if (node.operator === '!') return ['!', ...serializeDomain(node.children[0] as ParsedDomain)];
  if (node.children.length === 0) return [];
  if (node.children.length === 1) return serializeDomain(node.children[0] as ParsedDomain);
  const operators = Array.from({ length: node.children.length - 1 }, () => node.operator);
  return [...operators, ...node.children.flatMap((child) => serializeDomain(child))];
}

/** The children of an AND node, flattening nested ANDs (`DomainAnd`). */
function andOperands(node: ParsedDomain): ParsedDomain[] {
  if (node.kind === 'operator' && node.operator === '&') return node.children.flatMap(andOperands);
  return [node];
}

/**
 * `Domain.AND([...])` (domains.py:302-304, 615-639): the conjunction of the
 * given domains, flattening nested ANDs, dropping TRUE domains and keeping
 * Odoo's serialization order. An empty list is the TRUE domain `[]`.
 */
export function andDomains(domains: readonly Domain[]): Domain {
  const operands = domains.flatMap((domain) => andOperands(parseDomain(domain)));
  if (operands.length === 0) return [];
  if (operands.length === 1) return serializeDomain(operands[0] as ParsedDomain);
  const operators = Array.from({ length: operands.length - 1 }, () => '&' as const);
  return [...operators, ...operands.flatMap((operand) => serializeDomain(operand))];
}
