// _compute_totals (account_move_line.py:1256-1276) through the pkg-tax document seam.
// The base line is account.move._prepare_product_base_line_for_taxes_computation
// (account_move.py:1681-1707); the tax math is pkg-tax's computeBaseLinesTaxDetails,
// never reimplemented here.

import { computeBaseLinesTaxDetails } from '@odoo/pkg-tax';

import type {
  BaseLineInput,
  CompanyInput,
  CurrencyInput,
  GroupTaxInput,
  OpaqueId,
  TaxInput,
  TaxMode,
} from '@odoo/pkg-tax';

import type { MoveLineDisplayType } from './move-line';

export interface ProductBaseLineInput {
  /** The account.move.line id. pkg-tax base line ids are numbers. */
  readonly id: number;
  /** `move.is_invoice(include_receipts=True)`. */
  readonly isInvoice: boolean;
  /** `move.direction_sign`. */
  readonly directionSign: number;
  /** `move.invoice_currency_rate`. */
  readonly invoiceCurrencyRate: number;
  readonly priceUnit: number;
  readonly quantity: number;
  readonly discount?: number;
  /** `line.amount_currency`. */
  readonly amountCurrency: number;
  /** `line.balance`. */
  readonly balance: number;
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  readonly currency: CurrencyInput;
  readonly isRefund?: boolean;
  /** `line.document_tax_mode`. */
  readonly documentTaxMode?: TaxMode | false | null;
  readonly partnerId?: OpaqueId | null;
  readonly accountId?: OpaqueId | null;
  /** `line.product_id.account_tag_ids`. */
  readonly productTagIds?: readonly OpaqueId[];
  readonly excludedTaxIds?: readonly number[];
}

/**
 * _prepare_product_base_line_for_taxes_computation, pure fields only: an
 * invoice line uses its own price/quantity/discount and the invoice rate, any
 * other line its amount in currency as a single unit. `special_type`
 * (global discount, down payment) is not a pkg-tax base line field and is a
 * documented gap.
 */
export function prepareProductBaseLine(input: ProductBaseLineInput): BaseLineInput {
  const isInvoice = input.isInvoice;
  return {
    id: input.id,
    priceUnit: isInvoice ? input.priceUnit : input.amountCurrency,
    quantity: isInvoice ? input.quantity : 1.0,
    discount: isInvoice ? (input.discount ?? 0.0) : 0.0,
    rate: isInvoice
      ? input.invoiceCurrencyRate
      : input.balance
        ? Math.abs(input.amountCurrency / input.balance)
        : 0.0,
    taxes: input.taxes,
    currency: input.currency,
    isRefund: input.isRefund ?? false,
    specialMode: isInvoice ? false : 'total_excluded',
    documentTaxMode: input.documentTaxMode ?? false,
    partnerId: input.partnerId ?? null,
    accountId: input.accountId ?? null,
    productTagIds: input.productTagIds ?? [],
    ...(input.excludedTaxIds ? { excludedTaxIds: input.excludedTaxIds } : {}),
  };
}

export interface MoveLineTotalsInput extends ProductBaseLineInput {
  readonly displayType: MoveLineDisplayType;
  /** `line.move_id` is set. */
  readonly hasMove: boolean;
}

export interface MoveLineTotals {
  /** `price_subtotal`, False for a line that is not a taxed product line. */
  readonly priceSubtotal: number | false;
  /** `price_total`. */
  readonly priceTotal: number | false;
}

const TOTALS_DISPLAY_TYPES = new Set([
  'product',
  'cogs',
  'non_deductible_product',
  'non_deductible_product_total',
]);

/**
 * _compute_totals: only product-like lines of a move get a subtotal and a
 * total; they are the rounded tax details of that single base line.
 */
export function computeMoveLineTotals(
  input: MoveLineTotalsInput,
  company: CompanyInput,
): MoveLineTotals {
  if (!TOTALS_DISPLAY_TYPES.has(input.displayType) || !input.hasMove) {
    return { priceSubtotal: false, priceTotal: false };
  }
  const [computed] = computeBaseLinesTaxDetails([prepareProductBaseLine(input)], company);
  return {
    priceSubtotal: computed!.taxDetails.totalExcludedCurrency,
    priceTotal: computed!.taxDetails.totalIncludedCurrency,
  };
}
