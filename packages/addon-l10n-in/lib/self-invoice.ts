// Self-invoice (reverse charge) behavior of Odoo 20's l10n_in
// (l10n_in/models/account_invoice.py:348-457).

import type { GstRegistrationType, GstTreatment } from './gst';

/** One journal item of the tax totals adjustment. */
export interface SelfInvoiceTaxLine {
  readonly taxGroupId: number | null;
  readonly amountCurrency: number;
  readonly balance: number;
  readonly taxLineReverseCharge: boolean;
}

/** The tax totals fields the adjustment rewrites (a subset of Odoo's JSON). */
export interface SelfInvoiceTaxGroup {
  readonly id: number;
  taxAmountCurrency: number;
  taxAmount: number;
}

export interface SelfInvoiceSubtotal {
  readonly taxGroups: readonly SelfInvoiceTaxGroup[];
}

export interface SelfInvoiceTotals {
  totalAmountCurrency: number;
  totalAmount: number;
  readonly subtotals: readonly SelfInvoiceSubtotal[];
}

function deepCopy<T>(value: T): T {
  if (Array.isArray(value)) return value.map((entry) => deepCopy(entry)) as T;
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
        key,
        deepCopy(entry),
      ]),
    ) as T;
  }
  return value;
}

/**
 * `_l10n_in_get_invoice_totals_for_self_invoice` (account_invoice.py:348-386):
 * for a self invoice, each tax group containing a reverse-charge tax line gets
 * the positive side of its tax and the grand total is raised by it, so the
 * printed PDF shows the gross tax while the accounting move is untouched. The
 * input totals are deep-copied like Odoo's copy.deepcopy.
 */
export function adjustTaxTotalsForSelfInvoice<T extends SelfInvoiceTotals>(
  taxTotals: T,
  taxLines: readonly SelfInvoiceTaxLine[],
): T {
  const totals = deepCopy(taxTotals);
  let currencyToAdd = 0.0;
  let balanceToAdd = 0.0;
  for (const subtotal of totals.subtotals) {
    for (const taxGroup of subtotal.taxGroups) {
      const lines = taxLines.filter((line) => line.taxGroupId === taxGroup.id);
      if (!lines.some((line) => line.taxLineReverseCharge)) continue;
      const positiveCurrency = lines
        .filter((line) => line.amountCurrency > 0)
        .reduce((sum, line) => sum + line.amountCurrency, 0);
      const positiveBalance = lines
        .filter((line) => line.balance > 0)
        .reduce((sum, line) => sum + line.balance, 0);
      taxGroup.taxAmountCurrency = positiveCurrency;
      taxGroup.taxAmount = positiveBalance;
      currencyToAdd += positiveCurrency;
      balanceToAdd += positiveBalance;
    }
  }
  totals.totalAmountCurrency += currencyToAdd;
  totals.totalAmount += balanceToAdd;
  return totals;
}

/**
 * `_get_starting_sequence` (account_invoice.py:387-397): a self invoice starts
 * at `<journal code>/<year part>/0000` to stay within the 16 characters GSTR
 * summary submission allows. Null means Odoo's standard sequence applies.
 */
export function startingSequence(input: {
  readonly selfInvoice: boolean;
  readonly journalCode: string;
  readonly yearPart: string;
}): string | null {
  if (!input.selfInvoice) return null;
  return `${input.journalCode}/${input.yearPart}/0000`;
}

const GSTIN_REQUIRED_TREATMENTS = new Set<GstTreatment>([
  'regular',
  'composition',
  'special_economic_zone',
  'deemed_export',
]);

export type GstPostingIssue =
  | { readonly code: 'invalid-place-of-supply-tin'; readonly stateName: string }
  | { readonly code: 'company-state-missing'; readonly companyName: string }
  | {
      readonly code: 'partner-gstin-required';
      readonly partnerName: string;
      readonly partnerId: number;
      readonly treatmentLabel: string | null;
    };

/**
 * The checks `_post` runs on Indian GST-registered sale documents
 * (account_invoice.py:422-457), in Odoo's order: a place of supply without a
 * TIN, a company without a state, and a regulated GST treatment without the
 * partner GSTIN. Null means the move may post.
 */
export function gstPostingIssue(input: {
  readonly countryCode: string | null;
  readonly registrationType: GstRegistrationType | null;
  readonly isSaleDocument: boolean;
  readonly placeOfSupplyState: { readonly tin: string | null; readonly name: string } | null;
  readonly companyStateId: number | null;
  readonly companyName: string;
  readonly partnerVat: string | null | undefined;
  readonly partnerName: string;
  readonly partnerId: number;
  readonly gstTreatment: GstTreatment | null;
  readonly gstTreatmentLabels: Readonly<Partial<Record<GstTreatment, string>>>;
}): GstPostingIssue | null {
  if (input.countryCode !== 'IN' || !input.registrationType || !input.isSaleDocument) return null;
  if (input.placeOfSupplyState && !input.placeOfSupplyState.tin) {
    return { code: 'invalid-place-of-supply-tin', stateName: input.placeOfSupplyState.name };
  }
  if (input.companyStateId === null) {
    return { code: 'company-state-missing', companyName: input.companyName };
  }
  if (
    !input.partnerVat &&
    input.gstTreatment !== null &&
    GSTIN_REQUIRED_TREATMENTS.has(input.gstTreatment)
  ) {
    return {
      code: 'partner-gstin-required',
      partnerName: input.partnerName,
      partnerId: input.partnerId,
      treatmentLabel: input.gstTreatmentLabels[input.gstTreatment] ?? null,
    };
  }
  return null;
}
