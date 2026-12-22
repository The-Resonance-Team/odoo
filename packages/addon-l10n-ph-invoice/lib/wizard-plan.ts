import type { TaxMode } from '@odoo/pkg-tax';

import { adjustPriceUnitFromPrivilege, adjustTaxesFromPrivilege } from './adjust';
import type { TaxRecord } from './adjust';
import { checkCanModify, checkScopeInputs } from './wizard-document';
import type { MoveStateInput } from './wizard-document';
import type { PrivilegeApplication, WizardLineSource, WizardLineState } from './wizard-preview';
import { lineMatchesScope, privilegeAppliesToLine } from './scope';
import type { ApplyOn } from './types';

/**
 * Write plans of the discount-privilege wizard.
 *
 * Source: l10n_ph_invoice/wizard/l10n_ph_discount_privilege_wizard.py:
 * `action_confirm` :229-296, `action_remove_all` :298-303 and
 * `_remove_discount_privilege` :403-423. The plans carry the values Odoo
 * writes; the caller performs the writes and closes the wizard.
 */

/** The values `action_confirm` writes on one source line. */
export interface PrivilegeLineWrite {
  readonly privilegeId: number | null;
  readonly priceUnit: number;
  readonly originalPriceUnit: number;
  readonly taxIds: readonly number[];
  readonly originalTaxIds: readonly number[];
  readonly discount: number;
  readonly originalDiscount: number;
}

export type WizardLineAction = 'apply' | 'remove' | 'skip';

export interface WizardLinePlan {
  readonly lineId: number;
  readonly action: WizardLineAction;
  readonly write: PrivilegeLineWrite | null;
}

export interface PrivilegeApplyPlan {
  /** Odoo's UserError message, or null. */
  readonly error: string | null;
  /** `applied`: at least one line received the selected privilege. */
  readonly applied: boolean;
  readonly lines: readonly WizardLinePlan[];
}

export interface PlanApplyInput {
  readonly move: MoveStateInput;
  readonly applyOn: ApplyOn;
  /** Raw wizard `category_ids` selection, for the scope check. */
  readonly categoryIds: readonly number[];
  /** `scope_category_ids`, expanded to child categories. */
  readonly scopeCategoryIds: readonly number[];
  readonly productIds: readonly number[];
  readonly selectedPrivilege: PrivilegeApplication | null;
  readonly taxById: ReadonlyMap<number, TaxRecord>;
  readonly documentTaxMode?: TaxMode | false | null;
  readonly precisionRounding?: number;
  readonly lines: readonly WizardLineState[];
}

const NO_LINE_MATCHES_ERROR =
  'The selected discount privilege does not apply to any line of this document. Please check the product categories set on the privilege and the taxes applied to the lines.';

const skip = (lineId: number): WizardLinePlan => ({ lineId, action: 'skip', write: null });

const taxRecords = (ids: readonly number[], taxById: ReadonlyMap<number, TaxRecord>): TaxRecord[] =>
  ids.map((id) => {
    const tax = taxById.get(id);
    if (!tax) throw new Error(`Tax ${id} is missing from taxById`);
    return tax;
  });

/** `_remove_discount_privilege` (:403-423): restore the pre-privilege values. */
export function removalWrite(source: WizardLineSource): PrivilegeLineWrite | null {
  if (source.appliedPrivilegeId == null) return null;
  return {
    privilegeId: null,
    priceUnit: source.originalPriceUnit || source.priceUnit,
    originalPriceUnit: 0.0,
    taxIds: source.originalTaxIds.length > 0 ? source.originalTaxIds : source.taxIds,
    originalTaxIds: [],
    discount: source.originalDiscount,
    originalDiscount: 0.0,
  };
}

function applyWrite(
  source: WizardLineSource,
  privilege: PrivilegeApplication,
  input: PlanApplyInput,
): PrivilegeLineWrite {
  const originalDiscount =
    source.appliedPrivilegeId != null ? source.originalDiscount : source.discount;
  const price = adjustPriceUnitFromPrivilege({
    priceUnit: source.priceUnit,
    taxIds: taxRecords(source.taxIds, input.taxById),
    originalTaxIds: taxRecords(source.originalTaxIds, input.taxById),
    originalPriceUnit: source.originalPriceUnit,
    fiscalPosition: privilege.fiscalPosition,
    documentTaxMode: input.documentTaxMode,
    precisionRounding: input.precisionRounding,
    taxById: input.taxById,
  });
  const taxes = adjustTaxesFromPrivilege({
    taxIds: taxRecords(source.taxIds, input.taxById),
    originalTaxIds: taxRecords(source.originalTaxIds, input.taxById),
    fiscalPosition: privilege.fiscalPosition,
  });
  return {
    privilegeId: privilege.id,
    priceUnit: price.newPriceUnit,
    originalPriceUnit: price.originalPriceUnit,
    taxIds: taxes.newTaxIds,
    originalTaxIds: taxes.originalTaxIds,
    discount: privilege.discountAmount * 100.0,
    originalDiscount,
  };
}

/**
 * `action_confirm` (:229-296), without the writes: checks the document and the
 * scope, plans one write per matching or removal-marked line, and reports the
 * no-line-matched error.
 */
export function planApplyPrivileges(input: PlanApplyInput): PrivilegeApplyPlan {
  const modifyError = checkCanModify(input.move);
  if (modifyError) return { error: modifyError, applied: false, lines: [] };
  const hasRemovals = input.lines.some((line) => line.remove);
  if (!input.selectedPrivilege && !hasRemovals) {
    return { error: null, applied: false, lines: [] };
  }
  const scopeError = checkScopeInputs(input);
  if (scopeError) return { error: scopeError, applied: false, lines: [] };

  let applied = false;
  const lines = input.lines.map((line): WizardLinePlan => {
    if (!line.source) return skip(line.lineId);
    if (line.remove) {
      const write = removalWrite(line.source);
      return write ? { lineId: line.lineId, action: 'remove', write } : skip(line.lineId);
    }
    const privilege = input.selectedPrivilege;
    if (!privilege) return skip(line.lineId);
    const matches = lineMatchesScope({
      applyOn: input.applyOn,
      scopeCategoryIds: input.scopeCategoryIds,
      scopeProductIds: input.productIds,
      source: {
        productId: line.source.productId,
        productCategoryId: line.source.productCategoryId,
      },
    });
    const applies = privilegeAppliesToLine({
      privilegeCategoryIds: privilege.appliedCategoryIds,
      fiscalPosition: privilege.fiscalPosition,
      sourceCategoryId: line.source.productCategoryId,
      prePrivilegeTaxIds:
        line.source.originalTaxIds.length > 0 ? line.source.originalTaxIds : line.source.taxIds,
    });
    if (!matches || !applies) return skip(line.lineId);
    applied = true;
    return {
      lineId: line.lineId,
      action: 'apply',
      write: applyWrite(line.source, privilege, input),
    };
  });

  return {
    error: input.selectedPrivilege && !applied && !hasRemovals ? NO_LINE_MATCHES_ERROR : null,
    applied,
    lines,
  };
}

export interface PlanRemoveAllInput {
  readonly move: MoveStateInput;
  readonly lines: readonly WizardLineState[];
}

/** `action_remove_all` (:298-303): plan the restore write of every privileged line. */
export function planRemoveAllPrivileges(input: PlanRemoveAllInput): PrivilegeApplyPlan {
  const modifyError = checkCanModify(input.move);
  if (modifyError) return { error: modifyError, applied: false, lines: [] };
  return {
    error: null,
    applied: false,
    lines: input.lines.map((line): WizardLinePlan => {
      if (!line.source) return skip(line.lineId);
      const write = removalWrite(line.source);
      return write ? { lineId: line.lineId, action: 'remove', write } : skip(line.lineId);
    }),
  };
}
