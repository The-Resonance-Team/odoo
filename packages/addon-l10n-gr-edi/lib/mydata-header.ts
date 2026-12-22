/**
 * Pure myDATA header, address and payment values from Odoo 20
 * `l10n_gr_edi/models/account_move.py`.
 */
import {
  TYPES_WITH_FORBIDDEN_COUNTERPART,
  TYPES_WITH_MANDATORY_COUNTERPART,
  TYPES_WITH_MANDATORY_PAYMENT,
} from './classification-data';

/** The header and summary part of `invoice_values` (account_move.py:444-501). */
export interface InvoiceHeaderValues {
  header_series: string;
  header_aa: string;
  header_issue_date: string;
  header_invoice_type: string | null;
  header_currency: string;
  header_correlate: string;
  summary_total_net_value: number;
  summary_total_vat_amount: number;
  summary_total_withheld_amount: number;
  summary_total_fees_amount: number;
  summary_total_stamp_duty_amount: number;
  summary_total_other_taxes_amount: number;
  summary_total_deductions_amount: number;
  summary_total_gross_value: number;
}

/**
 * Header and summary values of one invoice.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:444-501`
 * (`_l10n_gr_edi_get_invoices_xml_vals`): the name is split on `/` into
 * series (all but the last part, joined with `_`) and serial number (last
 * part); the correlated invoice's mark is carried; totals come from the move
 * and the five non-VAT summary totals are fixed at 0. The `__move__` key that
 * Odoo adds for its move-to-XML mapping is not part of the returned values.
 */
export function invoiceHeaderValues(input: {
  name: string;
  /** ISO date (Odoo `move.date.isoformat()`). */
  issueDate: string;
  invType: string | null | undefined;
  currency: string;
  correlationMark?: string | null;
  amountUntaxed: number;
  amountTax: number;
  amountTotal: number;
}): InvoiceHeaderValues {
  const nameParts = input.name.split('/');
  return {
    header_series: nameParts.slice(0, -1).join('_'),
    header_aa: nameParts[nameParts.length - 1],
    header_issue_date: input.issueDate,
    header_invoice_type: input.invType ?? null,
    header_currency: input.currency,
    header_correlate: input.correlationMark || '',
    summary_total_net_value: input.amountUntaxed,
    summary_total_vat_amount: input.amountTax,
    summary_total_withheld_amount: 0,
    summary_total_fees_amount: 0,
    summary_total_stamp_duty_amount: 0,
    summary_total_other_taxes_amount: 0,
    summary_total_deductions_amount: 0,
    summary_total_gross_value: input.amountTotal,
  };
}

/** The address part of `invoice_values` (account_move.py:270-330). */
export interface AddressValues {
  issuer_vat_number: string;
  issuer_country: string;
  issuer_branch: number;
  issuer_name: string | null;
  issuer_postal_code: string | null;
  issuer_city: string | null;
  counterpart_vat: string | null;
  counterpart_country: string | null;
  counterpart_branch: number | null;
  counterpart_name: string | null;
  counterpart_postal_code: string | null;
  counterpart_city: string | null;
}

/**
 * Issuer and counterpart address values of an invoice.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:270-330`
 * (`_l10n_gr_edi_add_address_vals`): VATs lose their `EL`/`GR` substrings
 * (plain replace, not `vat.compact`); a non-Greek issuer adds its name, ZIP
 * and city; the counterpart is omitted for the forbidden-counterpart types
 * and adds name when non-Greek; ZIP and city are added when the type requires
 * the counterpart or the counterpart is non-Greek. Branch numbers default to
 * 0. Odoo encodes names and cities to ISO-8859-7 bytes; this port keeps them
 * as Unicode strings (the encoding is an unported gap).
 */
export function addressValues(input: {
  company: {
    countryCode: string;
    vat: string;
    name: string;
    zip: string | null;
    city: string | null;
    branchNumber: number | null;
  };
  partner: {
    countryCode: string;
    vat: string;
    name: string;
    zip: string | null;
    city: string | null;
    branchNumber: number | null;
  };
  invType: string | null | undefined;
}): AddressValues {
  const issuerNotFromGreece = input.company.countryCode !== 'GR';
  const invTypeAllowsCounterpart = !(
    TYPES_WITH_FORBIDDEN_COUNTERPART as readonly string[]
  ).includes(input.invType ?? '');
  const partnerNotFromGreece = input.partner.countryCode !== 'GR';
  const invTypeRequiresCounterpart = (
    TYPES_WITH_MANDATORY_COUNTERPART as readonly string[]
  ).includes(input.invType ?? '');

  const values: AddressValues = {
    issuer_vat_number: input.company.vat.replace('EL', '').replace('GR', ''),
    issuer_country: input.company.countryCode,
    issuer_branch: input.company.branchNumber || 0,
    issuer_name: null,
    issuer_postal_code: null,
    issuer_city: null,
    counterpart_vat: null,
    counterpart_country: null,
    counterpart_branch: null,
    counterpart_name: null,
    counterpart_postal_code: null,
    counterpart_city: null,
  };

  if (issuerNotFromGreece) {
    values.issuer_name = input.company.name;
    values.issuer_postal_code = input.company.zip;
    values.issuer_city = input.company.city || null;
  }

  if (invTypeAllowsCounterpart) {
    values.counterpart_vat = input.partner.vat.replace('EL', '').replace('GR', '');
    values.counterpart_country = input.partner.countryCode;
    values.counterpart_branch = input.partner.branchNumber || 0;
    if (partnerNotFromGreece) {
      values.counterpart_name = input.partner.name;
    }
  }

  if (invTypeRequiresCounterpart || (invTypeAllowsCounterpart && partnerNotFromGreece)) {
    values.counterpart_postal_code = input.partner.zip;
    values.counterpart_city = input.partner.city || null;
  }

  return values;
}

/** One partial-reconciliation group of a payment term line. */
export interface PaymentTermAmounts {
  /** `credit_amount_currency` of each partial matched against a debit. */
  matchedDebitAmounts: readonly number[];
  /** `debit_amount_currency` of each partial matched against a credit. */
  matchedCreditAmounts: readonly number[];
}

/**
 * Payment method details of an invoice.
 *
 * Odoo 20 `l10n_gr_edi/models/account_move.py:332-357`
 * (`_l10n_gr_edi_add_payment_method_vals`): for the payment-term lines, the
 * credit amount of every partial matched by a debit is listed first, then
 * the debit amount of every partial matched by a credit; each entry uses the
 * payment method or `1`. When nothing is listed and the type requires a
 * payment method, one zero-amount entry is added.
 */
export function paymentDetails(input: {
  paymentMethod: string | null | undefined;
  paymentTerms: readonly PaymentTermAmounts[];
  invType: string | null | undefined;
}): { type: string; amount: number }[] {
  const type = input.paymentMethod || '1';
  const details: { type: string; amount: number }[] = [];
  for (const term of input.paymentTerms) {
    for (const amount of term.matchedDebitAmounts) {
      details.push({ type, amount });
    }
  }
  for (const term of input.paymentTerms) {
    for (const amount of term.matchedCreditAmounts) {
      details.push({ type, amount });
    }
  }
  if (
    details.length === 0 &&
    (TYPES_WITH_MANDATORY_PAYMENT as readonly string[]).includes(input.invType ?? '')
  ) {
    details.push({ type, amount: 0 });
  }
  return details;
}
