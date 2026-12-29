// Minimal Odoo-style domain representation shared by the sale_timesheet
// helpers. A domain is a flat prefix list: leaves are [field, operator, value]
// and the combinators '&', '|' and '!' consume the following terms, exactly as
// Odoo's odoo/orm/domains.py serializes them.

export type DomainLeaf = readonly [field: string, operator: string, value: unknown];
export type DomainTerm = DomainLeaf | '&' | '|' | '!';
export type Domain = readonly DomainTerm[];

/** Odoo's implicit AND between consecutive terms, made explicit. */
export function and(...domains: readonly Domain[]): Domain {
  return combine('&', domains);
}

export function or(...domains: readonly Domain[]): Domain {
  return combine('|', domains);
}

export function not(domain: Domain): Domain {
  return ['!', ...domain];
}

function combine(operator: '&' | '|', domains: readonly Domain[]): Domain {
  const present = domains.filter((domain) => domain.length > 0);
  if (present.length === 0) return [];
  if (present.length === 1) return present[0];
  // Prefix notation nests to the left: [op, [op, a, b], c] flattens to
  // [op, op, a, b, c].
  const [first, second, ...rest] = present;
  let result: Domain = [operator, ...first, ...second];
  for (const domain of rest) {
    result = [operator, ...result, ...domain];
  }
  return result;
}
