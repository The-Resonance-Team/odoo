/** One Odoo search-domain leaf: `(field, operator, value)`. */
export type DomainLeaf = readonly [field: string, operator: string, value: unknown];

/** Odoo's prefix-notation domain terms, as `Domain.AND` flattens them. */
export type DomainTerm = DomainLeaf | '|' | '&' | '!';

/** A flattened Odoo search domain. */
export type Domain = readonly DomainTerm[];

/** A record reference for pure helpers that only read an id and a name. */
export interface IdName {
  readonly id: number;
  readonly name: string;
}
