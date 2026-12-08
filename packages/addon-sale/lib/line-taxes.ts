// _compute_tax_ids (odoo-old/addons/sale/models/sale_order_line.py:716-752).
//
// The ORM reads stay with the caller: company-filtered product taxes, the
// company sale tax and the fiscal position record. The fiscal position
// mapping is pkg-tax's mapTax, not a new implementation.
//
// Gaps: the per-company grouping and tax cache (:718-743) is ORM state, and the
// recompute_unit_price_on_tax_change context side effect (:745-749) is a
// recompute trigger.

import { mapTax } from '@odoo/pkg-tax/fiscal-position';

import type { FiscalPositionInput, MappedTaxInput } from '@odoo/pkg-tax/fiscal-position';
import type { OpaqueId } from '@odoo/pkg-tax';

export interface SaleLineTaxIdsInput {
  /** line.product_type; only 'combo' is special. */
  readonly productType?: string | null;
  readonly productId: OpaqueId | null;
  readonly displayType?: string | false | null;
  /** company.account_sale_tax_id for the line's company. */
  readonly companySaleTaxId?: OpaqueId | null;
  /** line.product_id.taxes_id._filter_taxes_by_company(). */
  readonly productTaxIds: readonly OpaqueId[];
  /** line.order_id.fiscal_position_id. */
  readonly fiscalPosition?: Pick<FiscalPositionInput, 'id' | 'taxMap'> | null;
  /** Tax restrictions mapTax reads; absent means unrestricted. */
  readonly taxes?: readonly MappedTaxInput[];
}

function asTaxIds(value: OpaqueId | null | undefined): readonly OpaqueId[] {
  return value === null || value === undefined ? [] : [value];
}

/** _compute_tax_ids: combo lines get none, else product taxes, the company sale tax for productless lines, mapped by the fiscal position. */
export function computeSaleLineTaxIds(input: SaleLineTaxIdsInput): readonly OpaqueId[] {
  if (input.productType === 'combo') return [];

  let taxes = input.productId ? input.productTaxIds : [];
  if (taxes.length === 0 && !input.productId && !input.displayType) {
    taxes = asTaxIds(input.companySaleTaxId);
  }
  if (taxes.length === 0) return [];

  const restrictions = input.taxes ?? [];
  return mapTax(
    input.fiscalPosition ?? null,
    taxes.map((id) => ({
      id,
      fiscalPositionIds: restrictions.find((tax) => tax.id === id)?.fiscalPositionIds ?? [],
    })),
  );
}
