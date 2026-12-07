// _compute_tax_ids and _get_computed_taxes (account_move_line.py:1296-1346).
// The ORM reads stay with the caller: company-filtered product taxes, account
// taxes, the company default taxes and the fiscal position record. The fiscal
// position mapping itself is pkg-tax's mapTax, not a new implementation.

import { mapTax } from '@odoo/pkg-tax/fiscal-position';

import type { FiscalPositionInput } from '@odoo/pkg-tax/fiscal-position';
import type { OpaqueId } from '@odoo/pkg-tax';

import type { MoveLineDisplayType } from './move-line';

/** Python truthiness of a record id: an empty recordset is False. */
function isFalsyId(id: OpaqueId | null | undefined): boolean {
  return id === null || id === undefined || id === 0 || id === '';
}

export interface MoveLineTaxIdsLine {
  readonly id: OpaqueId;
  readonly displayType: MoveLineDisplayType;
  /** `line.is_imported`. */
  readonly isImported: boolean;
  readonly productId: OpaqueId | null;
  /** `line.account_id.sudo().tax_ids`. */
  readonly accountTaxIds: readonly OpaqueId[];
  /** `line.tax_ids` before the compute. */
  readonly taxIds: readonly OpaqueId[];
  /** `line.product_id.sudo().taxes_id` filtered by the company. */
  readonly productTaxIds: readonly OpaqueId[];
  /** `line.product_id.sudo().supplier_taxes_id` filtered by the company. */
  readonly productSupplierTaxIds: readonly OpaqueId[];
}

export interface MoveLineTaxIdsMove {
  readonly moveType: string;
  /** `move.fiscal_position_id`, read for `map_tax`. */
  readonly fiscalPosition: FiscalPositionInput | null;
  /** `company.vat_disabled`. */
  readonly companyVatDisabled: boolean;
  /** `company.account_sale_tax_id`. */
  readonly companySaleTaxId: OpaqueId | null;
  readonly quickEditMode: boolean;
}

export interface MoveLineTaxIdsTax {
  readonly id: OpaqueId;
  /** `type_tax_use`: 'sale', 'purchase' or 'none'. */
  readonly typeTaxUse: 'sale' | 'purchase' | 'none';
  /** The fiscal positions this tax is restricted to, for mapTax. */
  readonly fiscalPositionIds?: readonly OpaqueId[];
}

export interface MoveLineTaxIdsContext {
  /** `context.get('from_invoice_tab')`. */
  readonly fromInvoiceTab?: boolean;
  /** `context.get('account_default_taxes')`. */
  readonly accountDefaultTaxes?: boolean;
  /** `context.get('skip_computed_taxes')`. */
  readonly skipComputedTaxes?: boolean;
  /** `_filter_taxes_by_company`, with the company hierarchy read by the caller. Identity when absent. */
  readonly filterTaxesByCompany?: (taxIds: readonly OpaqueId[]) => readonly OpaqueId[];
}

const TAX_IDS_SKIP_DISPLAY_TYPES = new Set([
  'line_section',
  'line_subsection',
  'line_note',
  'payment_term',
  'cogs',
]);

function isSaleDocument(moveType: string): boolean {
  return moveType === 'out_invoice' || moveType === 'out_refund' || moveType === 'out_receipt';
}

function isPurchaseDocument(moveType: string): boolean {
  return moveType === 'in_invoice' || moveType === 'in_refund' || moveType === 'in_receipt';
}

function typeOf(taxes: readonly MoveLineTaxIdsTax[], id: OpaqueId): 'sale' | 'purchase' | 'none' {
  const tax = taxes.find((candidate) => candidate.id === id);
  if (!tax) throw new Error(`tax ${String(id)} not provided`);
  return tax.typeTaxUse;
}

function getComputedTaxes(
  line: MoveLineTaxIdsLine,
  move: MoveLineTaxIdsMove,
  context: MoveLineTaxIdsContext,
  taxes: readonly MoveLineTaxIdsTax[],
): readonly OpaqueId[] {
  const sale = isSaleDocument(move.moveType);
  const purchase = isPurchaseDocument(move.moveType);

  if (move.companyVatDisabled && sale) {
    return move.companySaleTaxId === null ? [] : [move.companySaleTaxId];
  }

  const allAccountTaxes = line.accountTaxIds;
  let taxIds: readonly OpaqueId[];
  if (sale) {
    const accountTaxes = allAccountTaxes.filter((id) => typeOf(taxes, id) === 'sale');
    taxIds = line.productTaxIds.length ? line.productTaxIds : accountTaxes;
    if (
      !taxIds.length &&
      isFalsyId(line.productId) &&
      context.fromInvoiceTab &&
      !move.quickEditMode
    ) {
      taxIds = move.companySaleTaxId === null ? [] : [move.companySaleTaxId];
    }
  } else if (purchase) {
    const accountTaxes = allAccountTaxes.filter((id) => typeOf(taxes, id) === 'purchase');
    taxIds = line.productSupplierTaxIds.length ? line.productSupplierTaxIds : accountTaxes;
  } else if (context.accountDefaultTaxes) {
    taxIds = allAccountTaxes;
  } else {
    taxIds = context.skipComputedTaxes || move.moveType === 'entry' ? [] : allAccountTaxes;
  }

  if (taxIds.length && context.filterTaxesByCompany) {
    taxIds = context.filterTaxesByCompany(taxIds);
  }
  if (taxIds.length && move.fiscalPosition) {
    taxIds = mapTax(
      move.fiscalPosition,
      taxIds.map((id) => ({
        id,
        fiscalPositionIds: taxes.find((candidate) => candidate.id === id)?.fiscalPositionIds ?? [],
      })),
    );
  }
  return taxIds;
}

/**
 * _compute_tax_ids: lines that never get taxes keep their current ones; every
 * other line gets its computed taxes only when it has a product, or when the
 * account has taxes or the line has none yet (and it is not a discount).
 * Returns the resulting tax ids of the line.
 */
export function computeMoveLineTaxIds(
  line: MoveLineTaxIdsLine,
  move: MoveLineTaxIdsMove,
  context: MoveLineTaxIdsContext,
  taxes: readonly MoveLineTaxIdsTax[],
): readonly OpaqueId[] {
  if (TAX_IDS_SKIP_DISPLAY_TYPES.has(line.displayType) || line.isImported) return line.taxIds;
  const accountTaxes = line.accountTaxIds;
  if (
    !isFalsyId(line.productId) ||
    (line.displayType !== 'discount' && (accountTaxes.length > 0 || line.taxIds.length === 0))
  ) {
    return getComputedTaxes(line, move, context, taxes);
  }
  return line.taxIds;
}
