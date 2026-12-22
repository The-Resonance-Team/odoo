import { computeAll, isPriceIncluded } from '@odoo/pkg-tax';
import type { GroupTaxInput, TaxInput, TaxMode } from '@odoo/pkg-tax';
import { mapTax } from '@odoo/pkg-tax/fiscal-position';

import type { FiscalPositionRef } from './types';

/**
 * Price-unit and tax adjustment when a privilege is applied or removed.
 *
 * Source: l10n_ph_invoice/models/l10n_ph_discount_privilege_line_mixin.py:
 * `_adjust_price_unit_from_privilege` :111-135 and
 * `_adjust_taxes_from_privilege` :137-151;
 * odoo-old/addons/account/models/account_tax.py:1344-1392
 * (`_adapt_price_unit_to_another_taxes`) and :1142-1185 (`_get_tax_details`).
 */

/** An `account.tax` row with the ids of the fiscal positions it is restricted to. */
export interface TaxRecord extends TaxInput {
  /** `tax.fiscal_position_ids`, read by `map_tax` (partner.py:161-175). */
  readonly fiscalPositionIds?: readonly number[];
}

const mapTaxIds = (fiscalPosition: FiscalPositionRef, taxes: readonly TaxRecord[]): number[] =>
  mapTax(
    fiscalPosition,
    taxes.map((tax) => ({ id: tax.id, fiscalPositionIds: tax.fiscalPositionIds ?? [] })),
  ).map((id) => {
    // The port only deals in numeric tax ids, but pkg-tax ids are opaque.
    if (typeof id !== 'number') throw new Error(`Non-numeric tax id ${id}`);
    return id;
  });

const sameTaxes = (left: readonly TaxRecord[], right: readonly TaxRecord[]): boolean => {
  const leftIds = new Set(left.map((tax) => tax.id));
  const rightIds = new Set(right.map((tax) => tax.id));
  return leftIds.size === rightIds.size && [...leftIds].every((id) => rightIds.has(id));
};

const flattenTaxes = (taxes: readonly (TaxInput | GroupTaxInput)[]): TaxInput[] =>
  taxes.flatMap((tax) => (tax.amountType === 'group' ? flattenTaxes(tax.children) : [tax]));

export interface AdaptPriceUnitInput {
  readonly priceUnit: number;
  readonly originalTaxes: readonly TaxRecord[];
  readonly newTaxes: readonly TaxRecord[];
  readonly documentTaxMode?: TaxMode | false | null;
  /** `_get_tax_details` precision_rounding, 0.01 in this call. */
  readonly precisionRounding?: number;
}

/**
 * `_adapt_price_unit_to_another_taxes` (account_tax.py:1344-1392): only adapt
 * when every original tax is price-included; find the tax-excluded unit, then
 * add back the price-included amounts of the new taxes computed on it.
 */
export function adaptPriceUnitToAnotherTaxes(input: AdaptPriceUnitInput): number {
  const precisionRounding = input.precisionRounding ?? 0.01;
  if (
    sameTaxes(input.originalTaxes, input.newTaxes) ||
    input.originalTaxes.some((tax) => !isPriceIncluded(tax, input.documentTaxMode))
  ) {
    return input.priceUnit;
  }

  const originalDetails = computeAll({
    priceUnit: input.priceUnit,
    quantity: 1.0,
    taxes: input.originalTaxes,
    precisionRounding,
    roundingMethod: 'round_globally',
    documentTaxMode: input.documentTaxMode,
  });
  const priceUnitExcluded = originalDetails.totalExcluded;

  const newDetails = computeAll({
    priceUnit: priceUnitExcluded,
    quantity: 1.0,
    taxes: input.newTaxes,
    precisionRounding,
    roundingMethod: 'round_globally',
    specialMode: 'total_excluded',
  });
  const newTaxById = new Map(flattenTaxes(input.newTaxes).map((tax) => [tax.id, tax]));
  const delta = newDetails.taxesData.reduce((sum, data) => {
    const tax = newTaxById.get(data.taxId);
    return tax && isPriceIncluded(tax, input.documentTaxMode) ? sum + data.taxAmount : sum;
  }, 0.0);
  return priceUnitExcluded + delta;
}

export interface AdjustTaxesInput {
  readonly taxIds: readonly TaxRecord[];
  readonly originalTaxIds: readonly TaxRecord[];
  readonly fiscalPosition: FiscalPositionRef | null;
}

export interface AdjustedTaxes {
  readonly newTaxIds: readonly number[];
  readonly originalTaxIds: readonly number[];
}

/**
 * `_adjust_taxes_from_privilege` (mixin:137-151): with a fiscal position the
 * original taxes are mapped (falling back to the current ones); without one
 * the pre-privilege taxes are restored and the original set is cleared.
 */
export function adjustTaxesFromPrivilege(input: AdjustTaxesInput): AdjustedTaxes {
  if (input.fiscalPosition) {
    const original = input.originalTaxIds.length > 0 ? input.originalTaxIds : input.taxIds;
    return {
      newTaxIds: mapTaxIds(input.fiscalPosition, original),
      originalTaxIds: original.map((tax) => tax.id),
    };
  }
  const taxes = input.originalTaxIds.length > 0 ? input.originalTaxIds : input.taxIds;
  return { newTaxIds: taxes.map((tax) => tax.id), originalTaxIds: [] };
}

export interface AdjustPriceUnitFromPrivilegeInput {
  readonly priceUnit: number;
  readonly taxIds: readonly TaxRecord[];
  readonly originalTaxIds: readonly TaxRecord[];
  readonly originalPriceUnit: number;
  readonly fiscalPosition: FiscalPositionRef | null;
  readonly documentTaxMode?: TaxMode | false | null;
  readonly precisionRounding?: number;
  /** Every tax the mapping may produce, by id. */
  readonly taxById: ReadonlyMap<number, TaxRecord>;
}

export interface AdjustedPriceUnit {
  readonly newPriceUnit: number;
  readonly originalPriceUnit: number;
}

const resolveTaxes = (
  ids: readonly number[],
  taxById: ReadonlyMap<number, TaxRecord>,
): TaxRecord[] =>
  ids.map((id) => {
    const tax = taxById.get(id);
    if (!tax) throw new Error(`Tax ${id} is missing from taxById`);
    return tax;
  });

/**
 * `_adjust_price_unit_from_privilege` (mixin:111-135): with a fiscal position
 * the unit is adapted from the pre-privilege taxes to their mapped taxes and
 * the pre-privilege unit is remembered; without one a remembered unit is
 * restored, else the unit is kept.
 */
export function adjustPriceUnitFromPrivilege(
  input: AdjustPriceUnitFromPrivilegeInput,
): AdjustedPriceUnit {
  if (input.fiscalPosition) {
    const taxes = input.originalTaxIds.length > 0 ? input.originalTaxIds : input.taxIds;
    const mapped = resolveTaxes(mapTaxIds(input.fiscalPosition, taxes), input.taxById);
    return {
      newPriceUnit: adaptPriceUnitToAnotherTaxes({
        priceUnit: input.originalPriceUnit || input.priceUnit,
        originalTaxes: taxes,
        newTaxes: mapped,
        documentTaxMode: input.documentTaxMode,
        precisionRounding: input.precisionRounding,
      }),
      originalPriceUnit: input.originalPriceUnit || input.priceUnit,
    };
  }
  if (input.originalPriceUnit) {
    return { newPriceUnit: input.originalPriceUnit, originalPriceUnit: 0.0 };
  }
  return { newPriceUnit: input.priceUnit, originalPriceUnit: 0.0 };
}
