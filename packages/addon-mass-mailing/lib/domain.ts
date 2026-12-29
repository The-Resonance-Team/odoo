// Pure ports of the mailing domain decisions.
// Source: odoo-old/addons/mass_mailing/models/
//   mailing.mailing._compute_mailing_domain  mailing.py:465-473
//   mailing.mailing._parse_mailing_domain    mailing.py:1544-1550
//   mailing.mailing._get_default_mailing_domain mailing.py:1503-1507
//   mailing.filter._check_mailing_domain     mailing_filter.py:35-43
//   mailing.mailing._check_mailing_filter_model mailing.py:268-278
// The domain AST and its repr are ports of odoo/orm/domains.py:193-390
// (Domain.OR, DomainNary._flatten, DomainNary.__iter__).
// Searches (search_count), models and ir.model records stay with the caller.

import { parsePythonLiteral, PythonLiteral, pythonRepr, pythonTupleRepr } from './python-literal';

/** A domain in Odoo's Polish (prefix) notation: leaves plus '&', '|', '!'. */
export type Domain = PythonLiteral[];

/** A three-item condition, e.g. ('email', 'ilike', 'x'). */
export type DomainLeaf = PythonLiteral[];

/** literal_eval fallback used when the stored domain cannot be parsed. */
export const FALLBACK_DOMAIN: Domain = [['id', 'in', []]];

/** The TRUE domain repr: DomainBool(True).__iter__ (domains.py:169, 543). */
export const TRUE_DOMAIN: Domain = [[1, '=', 1]];

/** The FALSE domain repr: DomainBool(False).__iter__ (domains.py:170, 543). */
export const FALSE_DOMAIN: Domain = [[0, '=', 1]];

/**
 * `_parse_mailing_domain` (mailing.py:1544-1550): literal_eval, and the
 * fallback `[('id', 'in', [])]` on any exception. Like Odoo, a literal that
 * is not a list is returned as parsed; the caller's Domain() then rejects it.
 */
export function parseMailingDomain(text: string | false | null | undefined): Domain {
  if (typeof text !== 'string') {
    return FALLBACK_DOMAIN;
  }
  try {
    return parsePythonLiteral(text) as Domain;
  } catch {
    return FALLBACK_DOMAIN;
  }
}

/** Python repr of a domain, where three-item leaf arrays print as tuples. */
export function formatMailingDomain(domain: Domain): string {
  return `[${domain.map(formatDomainItem).join(', ')}]`;
}

function isLeaf(item: PythonLiteral): item is DomainLeaf {
  return (
    Array.isArray(item) &&
    item.length === 3 &&
    typeof item[0] === 'string' &&
    typeof item[1] === 'string'
  );
}

function formatDomainItem(item: PythonLiteral): string {
  if (isLeaf(item)) {
    return pythonTupleRepr(item);
  }
  if (Array.isArray(item)) {
    return `[${item.map(formatDomainItem).join(', ')}]`;
  }
  return pythonRepr(item);
}

type DomainAst =
  | { kind: 'true' }
  | { kind: 'false' }
  | { kind: 'leaf'; leaf: DomainLeaf }
  | { kind: 'not'; child: DomainAst }
  | { kind: 'and' | 'or'; children: DomainAst[] };

/** Domain.__new__ (domains.py:193-290): read a Polish-notation list as an AST. */
function parseDomainAst(domain: Domain): DomainAst {
  const stack: DomainAst[] = [];
  for (const item of [...domain].reverse()) {
    if (Array.isArray(item) && item.length === 3) {
      stack.push({ kind: 'leaf', leaf: item });
    } else if (item === '&' || item === '|') {
      const first = stack.pop();
      const second = stack.pop();
      if (!first || !second) {
        throw new ValueError(`malformed domain ${formatMailingDomain(domain)}`);
      }
      stack.push(combine(item === '&' ? 'and' : 'or', [first, second]));
    } else if (item === '!') {
      const child = stack.pop();
      if (!child) {
        throw new ValueError(`malformed domain ${formatMailingDomain(domain)}`);
      }
      stack.push(negate(child));
    } else {
      throw new ValueError(`invalid item in domain: ${pythonRepr(item)}`);
    }
  }
  if (stack.length === 1) {
    return stack[0];
  }
  return combine('and', [...stack].reverse());
}

class ValueError extends Error {}

/**
 * DomainNary._flatten (domains.py:628-647): boolean constants simplify,
 * children of the same operator flatten, and the list is never empty.
 */
function combine(kind: 'and' | 'or', children: readonly DomainAst[]): DomainAst {
  const zero = kind === 'and' ? { kind: 'true' as const } : { kind: 'false' as const };
  const ones = kind === 'and' ? { kind: 'false' as const } : { kind: 'true' as const };
  const flattened: DomainAst[] = [];
  for (const child of children) {
    if (child.kind === 'true' || child.kind === 'false') {
      if (child.kind !== zero.kind) {
        return ones;
      }
    } else if (child.kind === kind) {
      flattened.push(...child.children);
    } else {
      flattened.push(child);
    }
  }
  if (flattened.length === 0) {
    return zero;
  }
  if (flattened.length === 1) {
    return flattened[0];
  }
  return { kind, children: flattened };
}

/** Domain.__invert__ (domains.py:343-345) and DomainNot.__invert__ (domains.py:573-574). */
function negate(child: DomainAst): DomainAst {
  if (child.kind === 'true') {
    return { kind: 'false' };
  }
  if (child.kind === 'false') {
    return { kind: 'true' };
  }
  if (child.kind === 'not') {
    return child.child;
  }
  return { kind: 'not', child };
}

/** DomainNary.__iter__ (domains.py:649-652): operator prefix then children. */
function serializeDomain(ast: DomainAst): Domain {
  switch (ast.kind) {
    case 'true':
      return [...TRUE_DOMAIN];
    case 'false':
      return [...FALSE_DOMAIN];
    case 'leaf':
      return [ast.leaf];
    case 'not':
      return ['!', ...serializeDomain(ast.child)];
    default: {
      const operator = ast.kind === 'and' ? '&' : '|';
      return [
        ...Array.from({ length: ast.children.length - 1 }, () => operator),
        ...ast.children.flatMap(serializeDomain),
      ];
    }
  }
}

/**
 * Domain.OR (domains.py:307-309): the union of domains as one normalized
 * domain. Empty domains are TRUE, so any empty domain wins.
 */
export function orDomains(domains: readonly Domain[]): Domain {
  return serializeDomain(combine('or', domains.map(parseDomainAst)));
}

/**
 * `_compute_mailing_domain` (mailing.py:465-473): '' without a model,
 * otherwise the union of the selected dynamic lists' domains, or the
 * default domain when no list is selected. `defaultDomain` is
 * `_get_default_mailing_domain()` already evaluated by the caller.
 */
export function computeMailingDomain(input: {
  mailingModelId: number | false | null;
  filterDomains: readonly string[];
  defaultDomain: Domain;
}): string {
  if (!input.mailingModelId) {
    return '';
  }
  if (input.filterDomains.length > 0) {
    return formatMailingDomain(orDomains(input.filterDomains.map(parseMailingDomain)));
  }
  return formatMailingDomain(input.defaultDomain);
}

/** `_check_mailing_filter_model` (mailing.py:268-278): every list targets the mailing model. */
export function mailingFiltersMatchModel(
  mailingModelName: string | false,
  filterModelNames: readonly string[],
): boolean {
  return filterModelNames.every((filterModelName) => filterModelName === mailingModelName);
}

/** `_check_mailing_domain` (mailing_filter.py:35-43): only a non-empty domain is searched. */
export function mailingFilterDomainIsChecked(domainText: string): boolean {
  return domainText !== '[]';
}

/**
 * `_check_mailing_domain`: the domain must parse before it is searched.
 * Returns the parsed domain, or null when literal_eval would raise.
 */
export function parseMailingFilterDomain(domainText: string): Domain | null {
  try {
    return parsePythonLiteral(domainText) as Domain;
  } catch {
    return null;
  }
}
