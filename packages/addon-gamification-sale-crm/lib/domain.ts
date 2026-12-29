// Odoo domain shapes and the subset of domain evaluation this addon needs.
// Source: the domains of gamification_sale_crm's data records
// (odoo-old/addons/gamification_sale_crm/data/gamification_sale_crm_data.xml).

/** The operators used by the addon's domains. */
export type DomainOperator = '=' | '!=' | 'in' | 'not in';

/** A leaf value: a scalar for '=' / '!=', a list for 'in' / 'not in'. */
export type DomainScalar = string | number;
export type DomainValue = DomainScalar | readonly DomainScalar[];

/** An Odoo domain leaf: [Odoo field name, operator, value]. */
export type DomainLeaf = readonly [field: string, operator: DomainOperator, value: DomainValue];

/**
 * An Odoo domain in prefix (Polish) notation. '|', '&' and '!' apply to the
 * operands that follow, and adjacent terms are implicitly ANDed, e.g.
 * ['|', ('type', '=', 'lead'), ('type', '=', 'opportunity')].
 */
export type Domain = readonly (DomainLeaf | '&' | '|' | '!')[];

/**
 * One record's field values, keyed by Odoo field name (`move_type`,
 * `payment_state`, ...). Odoo's `False` for an empty char/many2one value is
 * modelled as null, like the other addon ports; an x2many value is a list of
 * ids.
 */
export type DomainRecord = Readonly<Record<string, unknown>>;

function matchesLeaf([field, operator, expected]: DomainLeaf, record: DomainRecord): boolean {
  const actual = record[field] ?? null;
  if (operator === '=') {
    return actual === expected;
  }
  // The goal engine evaluates the definition domain in SQL (_read_group or
  // search_count), where NULL satisfies neither a negated comparison nor a
  // list membership. Odoo's in-memory filtered_domain differs for False.
  if (actual === null) {
    return false;
  }
  if (operator === '!=') {
    return actual !== expected;
  }
  if (typeof expected === 'string' || typeof expected === 'number') {
    return false;
  }
  // A list-valued record field (an x2many) is matched by intersection, as in
  // Odoo's SQL join: ('all_group_ids', 'in', [id]) means the record has id.
  const included = Array.isArray(actual)
    ? actual.some((value) => expected.includes(value as DomainScalar))
    : expected.includes(actual as DomainScalar);
  return operator === 'in' ? included : !included;
}

/**
 * Evaluate an Odoo domain against one plain record. The prefix operators
 * '&', '|' and '!' and the leaf operators '=', '!=', 'in' and 'not in' are
 * supported; the other Odoo operators, relational paths, date arithmetic and
 * user expression interpolation are not ported.
 */
export function matchesDomain(domain: Domain, record: DomainRecord): boolean {
  if (domain.length === 0) {
    return true;
  }
  let position = 0;

  function parseTerm(): boolean {
    const token = domain[position];
    position += 1;
    if (token === '!') {
      return !parseTerm();
    }
    if (token === '|') {
      const left = parseTerm();
      const right = parseTerm();
      return left || right;
    }
    if (token === '&') {
      const left = parseTerm();
      const right = parseTerm();
      return left && right;
    }
    if (token === undefined) {
      throw new Error('matchesDomain: missing operand');
    }
    return matchesLeaf(token, record);
  }

  function parseExpression(): boolean {
    let result = parseTerm();
    while (position < domain.length) {
      if (domain[position] === '&') {
        position += 1;
      }
      const right = parseTerm();
      result = result && right;
    }
    return result;
  }

  return parseExpression();
}
