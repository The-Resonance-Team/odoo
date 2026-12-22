import type { ApplyOn, FiscalPositionRef, PrivilegeRef } from './types';

/**
 * Line scoping of the discount-privilege wizard.
 *
 * Source: l10n_ph_invoice/wizard/l10n_ph_discount_privilege_wizard.py:
 * `_line_matches_scope` :162-172, `_privilege_applies_to_line` :174-199,
 * `_get_preview_privilege_for_line` :201-209 and `_onchange_privilege_id`
 * :305-320.
 */

export interface ScopeLine {
  readonly productId: number | null;
  readonly productCategoryId: number | null;
}

export interface LineMatchesScopeInput {
  readonly applyOn: ApplyOn;
  /** Wizard `scope_category_ids`, already expanded to child categories. */
  readonly scopeCategoryIds: readonly number[];
  readonly scopeProductIds: readonly number[];
  readonly source: ScopeLine;
}

/**
 * `_line_matches_scope` (:162-172): all lines, category scope (a parent
 * category covers its children, hence the pre-expanded ids), or an explicit
 * non-empty product selection.
 */
export function lineMatchesScope(input: LineMatchesScopeInput): boolean {
  switch (input.applyOn) {
    case 'all':
      return true;
    case 'product_category':
      return (
        input.source.productCategoryId != null &&
        input.scopeCategoryIds.includes(input.source.productCategoryId)
      );
    case 'product':
      return (
        input.scopeProductIds.length > 0 &&
        input.source.productId != null &&
        input.scopeProductIds.includes(input.source.productId)
      );
    default:
      return false;
  }
}

export interface PrivilegeAppliesInput {
  /** `_l10n_ph_get_applied_category_ids()`, already expanded. */
  readonly privilegeCategoryIds: readonly number[];
  readonly fiscalPosition: FiscalPositionRef | null;
  readonly sourceCategoryId: number | null;
  /** `l10n_ph_original_tax_ids or tax_ids` of the line. */
  readonly prePrivilegeTaxIds: readonly number[];
}

/**
 * `_privilege_applies_to_line` (:174-199): an unrestricted privilege applies
 * everywhere; a category restriction must contain the line's category; a
 * fiscal-position privilege must map at least one pre-privilege tax, so
 * VAT-exempt or zero-rated lines are left untouched.
 */
export function privilegeAppliesToLine(input: PrivilegeAppliesInput): boolean {
  if (
    input.privilegeCategoryIds.length > 0 &&
    (input.sourceCategoryId == null || !input.privilegeCategoryIds.includes(input.sourceCategoryId))
  ) {
    return false;
  }
  if (input.fiscalPosition) {
    const taxMap = input.fiscalPosition.taxMap;
    if (!input.prePrivilegeTaxIds.some((taxId) => Boolean(taxMap.get(taxId)?.length))) {
      return false;
    }
  }
  return true;
}

export interface PreviewPrivilegeInput extends LineMatchesScopeInput, PrivilegeAppliesInput {
  readonly selectedPrivilege: PrivilegeRef | null;
  readonly appliedPrivilege: PrivilegeRef | null;
}

/**
 * `_get_preview_privilege_for_line` (:201-209): the selected privilege when it
 * matches the scope and applies, otherwise the privilege already on the line.
 */
export function previewPrivilegeForLine(input: PreviewPrivilegeInput): PrivilegeRef | null {
  if (input.selectedPrivilege && lineMatchesScope(input) && privilegeAppliesToLine(input)) {
    return input.selectedPrivilege;
  }
  return input.appliedPrivilege;
}

export interface OnchangePrivilegeInput {
  readonly hasPrivilege: boolean;
  /** `privilege._l10n_ph_get_applied_category_ids()`, already expanded. */
  readonly privilegeCategoryIds: readonly number[];
  /** `available_category_ids._origin` of the wizard. */
  readonly availableCategoryIds: readonly number[];
}

export interface OnchangePrivilegeResult {
  readonly applyOn: 'product_category';
  readonly categoryIds: readonly number[];
}

/**
 * `_onchange_privilege_id` (:305-320): a category-scoped privilege switches the
 * scope to Product Categories and pre-selects the categories that are also
 * available on the document. Returns null when the scope must not change.
 */
export function onchangePrivilegeScope(
  input: OnchangePrivilegeInput,
): OnchangePrivilegeResult | null {
  if (!input.hasPrivilege || input.privilegeCategoryIds.length === 0) return null;
  const available = new Set(input.availableCategoryIds);
  const categoryIds = input.privilegeCategoryIds.filter((id) => available.has(id));
  if (categoryIds.length === 0) return null;
  return { applyOn: 'product_category', categoryIds };
}
