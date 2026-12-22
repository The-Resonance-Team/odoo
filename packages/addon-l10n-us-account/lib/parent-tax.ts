/**
 * account.tax exempt/nontaxable parent constraint of l10n_us_account
 * (models/account_tax.py:71-86).
 *
 * The Odoo constraint walks a recordset; this port takes the plain-link form
 * of one tax: its parent and child ids plus the parents' own parent links.
 * Odoo unions the exempt and nontaxable parent many2ones, so `parents` are
 * the records of that union.
 */

/** Which Odoo ValidationError the links would raise. */
export type UsParentTaxViolation = 'self_parent' | 'nested_parent';

/** The Odoo messages, untranslated (account_tax.py:79, :86). */
export const US_PARENT_TAX_MESSAGES: Readonly<Record<UsParentTaxViolation, string>> = {
  self_parent: 'A tax cannot be its own exempt or nontaxable tax.',
  nested_parent: 'An exempt or nontaxable tax cannot have exempt or nontaxable taxes of its own.',
};

export class UsParentTaxError extends Error {
  readonly code: UsParentTaxViolation;

  constructor(code: UsParentTaxViolation) {
    super(US_PARENT_TAX_MESSAGES[code]);
    this.name = 'UsParentTaxError';
    this.code = code;
  }
}

/** One tax's links, as the constraint reads them. */
export interface UsParentTaxLink {
  readonly id: bigint;
  readonly exemptParentIds: readonly bigint[];
  readonly nontaxableParentIds: readonly bigint[];
  readonly exemptChildIds: readonly bigint[];
  readonly nontaxableChildIds: readonly bigint[];
}

/**
 * The constraint decision (account_tax.py:75-86): a tax in its own parent
 * union is the self error; when it has a parent, any child link or any parent
 * link on the parent is the nesting error. Self wins over nesting, as in Odoo.
 */
export function usParentTaxViolation(
  tax: UsParentTaxLink,
  parents: readonly UsParentTaxLink[],
): UsParentTaxViolation | null {
  const parentIds = new Set([...tax.exemptParentIds, ...tax.nontaxableParentIds]);
  if (parentIds.has(tax.id)) return 'self_parent';
  if (parentIds.size === 0) return null;
  const linkedParents = parents.filter((parent) => parentIds.has(parent.id));
  const hasChildTax = tax.exemptChildIds.length > 0 || tax.nontaxableChildIds.length > 0;
  const parentHasParent = linkedParents.some(
    (parent) => parent.exemptParentIds.length > 0 || parent.nontaxableParentIds.length > 0,
  );
  return hasChildTax || parentHasParent ? 'nested_parent' : null;
}

/** Raise Odoo's ValidationError equivalent, or do nothing when valid. */
export function validateUsParentTax(
  tax: UsParentTaxLink,
  parents: readonly UsParentTaxLink[],
): void {
  const violation = usParentTaxViolation(tax, parents);
  if (violation !== null) throw new UsParentTaxError(violation);
}
