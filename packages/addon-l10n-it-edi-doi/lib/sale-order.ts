// `sale.order` Declaration of Intent decisions.
//
// Source: odoo-old/addons/l10n_it_edi_doi/models/sale_order.py (pinned Odoo
// 20). Computes are reduced to the decision they make; ORM writes and record
// iteration are the caller's.

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

import { sameIds, sameIdSet } from './ids';

import type { DoiDeclarationRecord, DoiTaxRef } from './types';

/** `_compute_l10n_it_edi_doi_date` (:42-45): order date, else today. */
export function saleOrderDoiDate(dateOrder: string | null, today: string): string {
  return dateOrder ?? today;
}

/** `_compute_l10n_it_edi_doi_use` (:47-51): selected, or an Italian partner. */
export function saleOrderDoiUse(declarationId: number | null, countryCode: string | null): boolean {
  return Boolean(declarationId) || countryCode === 'IT';
}

/** One sale order line, reduced. `id` is null for a line that has no persisted id. */
export interface DoiSaleOrderLine {
  readonly id: number | null;
  readonly taxIds: readonly number[];
  readonly productUomQty: number;
  readonly qtyInvoicedPosted: number;
  readonly priceUnit: number;
  readonly discount: number | null;
}

/** One sale order, reduced. */
export interface DoiSaleOrder {
  readonly id: number;
  readonly declarationId: number | null;
  readonly notYetInvoiced: number;
  readonly lines: readonly DoiSaleOrderLine[];
}

/** What `_l10n_it_edi_doi_get_amount_not_yet_invoiced` reads (:212-256). */
export interface AmountNotYetInvoicedInput {
  readonly declaration: Pick<DoiDeclarationRecord, 'id' | 'currency'> | null;
  readonly orders: readonly DoiSaleOrder[];
  /** `declaration.company_id.l10n_it_edi_doi_tax_id.ids`. */
  readonly declarationTaxIds: readonly number[];
  /** Sale order line id -> extra invoiced quantity. */
  readonly additionalInvoicedQty?: Readonly<Record<number, number>>;
}

/**
 * `_l10n_it_edi_doi_get_amount_not_yet_invoiced` (:212-256): for orders using
 * the declaration, the not-yet-invoiced amount of lines carrying exactly the
 * Declaration of Intent tax, counted only when positive at the currency
 * rounding. `additionalInvoicedQty` simulates an invoice being posted.
 */
export function saleOrderAmountNotYetInvoiced(input: AmountNotYetInvoicedInput): number {
  const { declaration } = input;
  if (!declaration) {
    return 0;
  }
  if (input.declarationTaxIds.length === 0) {
    return 0;
  }
  const additional = input.additionalInvoicedQty ?? {};
  const hasAdditional = Object.keys(additional).length > 0;
  let notYetInvoiced = 0;
  for (const order of input.orders) {
    if (order.declarationId !== declaration.id) {
      continue;
    }
    const orderLines = order.lines.filter((line) => sameIds(line.taxIds, input.declarationTaxIds));
    let orderNotYetInvoiced = 0;
    for (const line of orderLines) {
      const priceReduce = line.priceUnit * (1 - (line.discount ?? 0) / 100);
      let qtyInvoiced = line.qtyInvoicedPosted;
      if (line.id !== null && hasAdditional) {
        qtyInvoiced += additional[line.id] ?? 0;
      }
      const qtyToInvoice = line.productUomQty - qtyInvoiced;
      orderNotYetInvoiced += priceReduce * qtyToInvoice;
    }
    if (compareCurrencyAmounts(orderNotYetInvoiced, 0, declaration.currency.rounding) > 0) {
      notYetInvoiced += orderNotYetInvoiced;
    }
  }
  return notYetInvoiced;
}

/** What `_l10n_it_edi_doi_check_configuration` (:148-175) checks per order. */
export interface SaleOrderConfigurationInput {
  readonly declarationSelected: boolean;
  /** `_get_validity_warnings(..., only_blocking=True, sales_order=True)`. */
  readonly blockingValidityWarnings: readonly string[];
  readonly declarationTax: DoiTaxRef | null;
  readonly lines: readonly { readonly taxIds: readonly number[] }[];
}

/**
 * `_l10n_it_edi_doi_check_configuration` (:148-175): blocking warnings, the
 * tax-without-declaration error, and the single-tax rule. The `UserError`
 * raise is the caller's.
 */
export function saleOrderConfigurationErrors(input: SaleOrderConfigurationInput): string[] {
  const errors: string[] = [];
  if (input.declarationSelected) {
    errors.push(...input.blockingValidityWarnings);
  }
  const tax = input.declarationTax;
  if (tax === null) {
    return errors;
  }
  const declarationTaxLines = input.lines.filter((line) => line.taxIds.includes(tax.id));
  if (declarationTaxLines.length > 0 && !input.declarationSelected) {
    errors.push(
      `Given the tax ${tax.name} is applied, there should be a Declaration of Intent selected.`,
    );
  }
  if (declarationTaxLines.some((line) => !sameIdSet(line.taxIds, [tax.id]))) {
    errors.push(`A line using tax ${tax.name} should not contain any other taxes`);
  }
  return errors;
}

/**
 * `_prepare_invoice` (:121-136): carry the declaration to the invoice only
 * when it has no validity warning at the day of invoicing.
 */
export function prepareInvoiceDeclarationId(
  declarationId: number | null,
  validityWarnings: readonly string[],
): number | null {
  if (declarationId === null) {
    return null;
  }
  return validityWarnings.length === 0 ? declarationId : null;
}
