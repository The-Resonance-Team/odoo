// Declaration of Intent master data and amount helpers.
//
// Source: odoo-old/addons/l10n_it_edi_doi/models/declaration_of_intent.py
// (pinned Odoo 20 commit 67611077d3ee). Recordset iteration, stored computes
// and the ORM are the caller's; each function here decides one declaration.

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

import type { DoiDomainItem, DoiState } from './types';

/** The `state` selection values, in Odoo order (:14-30). */
export const DOI_STATES: readonly DoiState[] = ['draft', 'active', 'revoked', 'terminated'];

/** One document amount feeding the declaration computes. */
export interface DoiDocumentAmount {
  readonly state: string;
  readonly amount: number;
}

/** `_compute_display_name` (:146-149): `"<protocol 1>-<protocol 2>"`. */
export function declarationDisplayName(
  protocolNumberPart1: string,
  protocolNumberPart2: string,
): string {
  return `${protocolNumberPart1}-${protocolNumberPart2}`;
}

/**
 * `_compute_invoiced` (:151-157): sum of the Declaration of Intent amounts of
 * posted invoices and refunds.
 */
export function computeInvoiced(invoices: readonly DoiDocumentAmount[]): number {
  return invoices
    .filter((invoice) => invoice.state === 'posted')
    .reduce((total, invoice) => total + invoice.amount, 0);
}

/**
 * `_compute_not_yet_invoiced` (:159-165): sum of the not-yet-invoiced amounts
 * of confirmed sale orders.
 */
export function computeNotYetInvoiced(orders: readonly DoiDocumentAmount[]): number {
  return orders
    .filter((order) => order.state === 'sale')
    .reduce((total, order) => total + order.amount, 0);
}

/** `_compute_remaining` (:167-170): threshold minus invoiced and not yet invoiced. */
export function computeRemaining(
  threshold: number,
  invoiced: number,
  notYetInvoiced: number,
): number {
  return threshold - invoiced - notYetInvoiced;
}

/** What `_build_threshold_warning_message` reads from the declaration and its currency. */
export interface ThresholdWarningInput {
  readonly displayName: string;
  readonly threshold: number;
  readonly invoiced: number;
  readonly notYetInvoiced: number;
  /** The declaration currency rounding, for `compare_amounts`. */
  readonly rounding: number;
  /** `formatLang(env, amount, currency_obj=currency)` for the declaration currency. */
  readonly formatAmount: (amount: number) => string;
}

/**
 * `_build_threshold_warning_message` (:172-193): empty while the updated
 * remaining is not negative at the currency rounding, otherwise the banner
 * text. The translation wrapper is not ported (English source text).
 */
export function buildThresholdWarningMessage(input: ThresholdWarningInput): string {
  const updatedRemaining = input.threshold - input.invoiced - input.notYetInvoiced;
  if (compareCurrencyAmounts(updatedRemaining, 0, input.rounding) >= 0) {
    return '';
  }
  return (
    `Pay attention, the threshold of your Declaration of Intent ${input.displayName} of ${input.formatAmount(input.threshold)} is exceeded by ${input.formatAmount(-updatedRemaining)}, this document included.\n` +
    `Invoiced: ${input.formatAmount(input.invoiced)}; Not Yet Invoiced: ${input.formatAmount(input.notYetInvoiced)}`
  );
}

/** What the Declaration of Intent lookup reads from the document. */
export interface ValidDeclarationLookup {
  readonly companyId: number;
  readonly currencyId: number;
  readonly commercialPartnerId: number;
  readonly date: string;
}

/**
 * `_fetch_valid_declaration_of_intent` (:237-251): active, same company,
 * currency and commercial partner, covering `date`, with a positive
 * remaining amount. The search itself (and `limit=1`) is the caller's.
 */
export function validDeclarationDomain(lookup: ValidDeclarationLookup): DoiDomainItem[] {
  return [
    ['state', '=', 'active'],
    ['company_id', '=', lookup.companyId],
    ['currency_id', '=', lookup.currencyId],
    ['partner_id', '=', lookup.commercialPartnerId],
    ['start_date', '<=', lookup.date],
    ['end_date', '>=', lookup.date],
    ['remaining', '>', 0],
  ];
}
