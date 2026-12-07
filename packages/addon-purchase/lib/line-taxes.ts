// _compute_tax_id (odoo-old/addons/purchase/models/purchase_order_line.py:192-199).
//
// The ORM reads stay with the caller: the company-filtered supplier taxes and
// the fiscal position record (order.fiscal_position_id or
// _get_fiscal_position(partner)). The fiscal position mapping is pkg-tax's
// mapTax, not a new implementation.
//
// Unlike sale, purchase has no combo branch and no company default tax: the
// product's supplier taxes are the only source.

import { mapTax } from '@odoo/pkg-tax/fiscal-position';

import type { FiscalPositionInput, MappedTaxInput } from '@odoo/pkg-tax/fiscal-position';
import type { OpaqueId } from '@odoo/pkg-tax';

export interface PurchaseLineTaxIdsInput {
  /** line.product_id.supplier_taxes_id._filter_taxes_by_company(line.company_id). */
  readonly productTaxIds: readonly OpaqueId[];
  /** line.order_id.fiscal_position_id or the fiscal position resolved from the partner. */
  readonly fiscalPosition?: Pick<FiscalPositionInput, 'id' | 'taxMap'> | null;
  /** Tax restrictions mapTax reads; absent means unrestricted. */
  readonly taxes?: readonly MappedTaxInput[];
}

/** _compute_tax_id: the company-filtered supplier taxes mapped by the fiscal position. */
export function computePurchaseLineTaxIds(input: PurchaseLineTaxIdsInput): readonly OpaqueId[] {
  if (input.productTaxIds.length === 0) return [];

  const restrictions = input.taxes ?? [];
  return mapTax(
    input.fiscalPosition ?? null,
    input.productTaxIds.map((id) => ({
      id,
      fiscalPositionIds: restrictions.find((tax) => tax.id === id)?.fiscalPositionIds ?? [],
    })),
  );
}
