/**
 * A plain tree for Odoo domains.
 *
 * Odoo 20 builds domains with `Domain.AND` / `Domain.OR` (an implicit '&'
 * normalizes to explicit leaves). The rewrite keeps the same grouping as a
 * tree so a caller can evaluate or translate it; the ORM evaluation itself is
 * not part of a pure port.
 */

/** One domain operand: strings, integers, booleans or an id list for `in`. */
export type PosDomainValue = string | number | boolean | readonly number[];

/** A single `(field, operator, value)` condition. */
export interface PosDomainLeaf {
  readonly type: 'leaf';
  readonly field: string;
  readonly operator: '=' | '!=' | 'in';
  readonly value: PosDomainValue;
}

/** An `AND` / `OR` of nested domains, preserving Odoo's grouping. */
export interface PosDomainGroup {
  readonly type: 'and' | 'or';
  readonly children: readonly PosDomain[];
}

export type PosDomain = PosDomainLeaf | PosDomainGroup;
