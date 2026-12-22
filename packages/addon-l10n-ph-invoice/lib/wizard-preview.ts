import { previewDiscountAmount } from './amounts';
import { previewPrivilegeForLine } from './scope';
import type { ApplyOn, PrivilegeRef } from './types';

/**
 * Preview computes of the discount-privilege wizard lines.
 *
 * Source: l10n_ph_invoice/wizard/l10n_ph_discount_privilege_wizard.py:
 * `_compute_name` :363-366, `_compute_category_id` :368-373 and
 * `_compute_preview_fields` :375-397.
 */

/** A privilege as the wizard applies it; categories are already expanded. */
export interface PrivilegeApplication extends PrivilegeRef {
  readonly appliedCategoryIds: readonly number[];
  readonly fiscalPosition: import('./types').FiscalPositionRef | null;
}

/** The source invoice line of a wizard line. */
export interface WizardLineSource {
  readonly productId: number | null;
  readonly productCategoryId: number | null;
  readonly taxIds: readonly number[];
  readonly originalTaxIds: readonly number[];
  readonly priceUnit: number;
  readonly originalPriceUnit: number;
  readonly discount: number;
  readonly originalDiscount: number;
  readonly appliedPrivilegeId: number | null;
}

export interface WizardLineState {
  readonly lineId: number;
  readonly source: WizardLineSource | null;
  readonly remove: boolean;
}

export interface WizardLinePreviewInput {
  readonly source: {
    readonly productId: number | null;
    readonly productCategoryId: number | null;
    readonly prePrivilegeTaxIds: readonly number[];
    readonly appliedPrivilege: PrivilegeRef | null;
  };
  readonly selectedPrivilege: PrivilegeApplication | null;
  readonly applyOn: ApplyOn;
  readonly scopeCategoryIds: readonly number[];
  readonly scopeProductIds: readonly number[];
  readonly remove: boolean;
  /** Computed by discountPriceDetails for the line. */
  readonly grossPriceSubtotal: number;
}

export interface WizardLinePreview {
  readonly hasDiscountPrivilege: boolean;
  readonly hasAppliedDiscountPrivilege: boolean;
  /** Percent, 0 when no privilege applies. */
  readonly discount: number;
  readonly discountAmount: number;
}

/**
 * `_compute_preview_fields` (:375-397): the projected privilege (selected when
 * it applies, else the applied one), the discount percent and the amount.
 */
export function previewWizardLine(input: WizardLinePreviewInput): WizardLinePreview {
  let privilege = previewPrivilegeForLine({
    selectedPrivilege: input.selectedPrivilege,
    appliedPrivilege: input.source.appliedPrivilege,
    applyOn: input.applyOn,
    scopeCategoryIds: input.scopeCategoryIds,
    scopeProductIds: input.scopeProductIds,
    source: {
      productId: input.source.productId,
      productCategoryId: input.source.productCategoryId,
    },
    privilegeCategoryIds: input.selectedPrivilege?.appliedCategoryIds ?? [],
    fiscalPosition: input.selectedPrivilege?.fiscalPosition ?? null,
    sourceCategoryId: input.source.productCategoryId,
    prePrivilegeTaxIds: input.source.prePrivilegeTaxIds,
  });
  if (input.remove) privilege = null;
  return {
    hasDiscountPrivilege: privilege != null,
    hasAppliedDiscountPrivilege: !input.remove && input.source.appliedPrivilege != null,
    discount: privilege ? privilege.discountAmount * 100.0 : 0.0,
    discountAmount: previewDiscountAmount({
      privilegeDiscountAmount: privilege?.discountAmount ?? null,
      grossPriceSubtotal: input.grossPriceSubtotal,
    }),
  };
}

export interface WizardLineDisplay {
  readonly name: string;
  readonly categoryId: number | null;
}

/** `_compute_name` (:363-366) and `_compute_category_id` (:368-373). */
export function wizardLineDisplay(
  source: { readonly label: string; readonly productCategoryId: number | null } | null,
): WizardLineDisplay {
  return {
    name: source?.label ?? '',
    categoryId: source?.productCategoryId ?? null,
  };
}
