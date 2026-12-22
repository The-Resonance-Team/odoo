// Pure port of `account.move._l10n_hu_edi_check_invoices` of Odoo 20
// l10n_hu_edi (odoo-old/addons/l10n_hu_edi/models/account_move.py:325-462).
// Odoo builds recordset-based alerts with actions; here each alert carries the
// model and ids of the records it points at, and the caller builds the action.

import type {
  HuCheckBankAccount,
  HuCheckCompany,
  HuCheckErrors,
  HuCheckInvoice,
  HuCheckKey,
  HuCheckPartner,
  HuCheckRecordModel,
} from './checks-types';
import { HU_BANK_ACCOUNT_RE, HU_VAT_RE } from './vat';

const NOT_SENT_STATES: readonly (string | null | undefined)[] = [
  undefined,
  null,
  '',
  'rejected',
  'cancelled',
];

function uniqueById<T extends { readonly id: number }>(items: readonly T[]): T[] {
  const seen = new Set<number>();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}

function missingAddress(value: {
  readonly countryCode?: string | null;
  readonly zip?: string | null;
  readonly city?: string | null;
  readonly street?: string | null;
}): boolean {
  return !value.countryCode || !value.zip || !value.city || !value.street;
}

/**
 * _l10n_hu_edi_check_invoices (account_move.py:325-462): every alert Odoo can
 * raise before sending invoices to NAV, in Odoo's order. The recordset unions
 * of Odoo are the unique-by-id record lists here.
 */
export function checkHuInvoices(invoices: readonly HuCheckInvoice[]): HuCheckErrors {
  const companies = uniqueById(invoices.map((invoice) => invoice.company));
  const partners = uniqueById(invoices.map((invoice) => invoice.partner));
  const banks = uniqueById(
    invoices
      .map((invoice) => invoice.partnerBank)
      .filter((bank): bank is HuCheckBankAccount => Boolean(bank)),
  );
  const lines = uniqueById(invoices.flatMap((invoice) => invoice.lines));
  const taxes = uniqueById(lines.flatMap((line) => line.taxes));
  const selfIds = new Set(invoices.map((invoice) => invoice.id));

  const chainInvoices = uniqueById(
    invoices.flatMap((invoice) =>
      invoice.chainInvoices.filter(
        (chainInvoice) =>
          chainInvoice.id < invoice.id &&
          NOT_SENT_STATES.includes(chainInvoice.ediState) &&
          !selfIds.has(chainInvoice.id),
      ),
    ),
  );

  const advanceInvoices = uniqueById(
    invoices.flatMap((invoice) =>
      invoice.advanceInvoices.filter(
        (advance) =>
          !['in_payment', 'paid', 'partial'].includes(advance.paymentState ?? '') ||
          (NOT_SENT_STATES.includes(advance.ediState) && !selfIds.has(advance.id)),
      ),
    ),
  );

  const notOneVatTax = invoices.filter((invoice) =>
    invoice.lines
      .filter((line) => line.displayType === 'product')
      .some((line) => line.taxes.filter((tax) => tax.navTaxType).length !== 1),
  );

  const errors: HuCheckErrors = {};
  const add = (
    key: HuCheckKey,
    records: readonly { readonly id: number }[],
    model: HuCheckRecordModel,
    message: string,
    actionText: string,
  ): void => {
    const unique = uniqueById(records);
    if (unique.length) {
      errors[key] = {
        message,
        actionText,
        records: { model, ids: unique.map((record) => record.id) },
      };
    }
  };

  const companyAddressMissing = (company: HuCheckCompany): boolean => missingAddress(company);
  const partnerAddressMissing = (partner: HuCheckPartner): boolean =>
    partner.isCompany && missingAddress(partner);

  add(
    'l10n_hu_edi_company_vat_missing',
    companies.filter((company) => !company.vat),
    'res.company',
    'Please set company VAT number!',
    'View Company/ies',
  );
  add(
    'l10n_hu_edi_company_vat_invalid',
    companies.filter(
      (company) =>
        (company.vat && !HU_VAT_RE.test(company.vat)) ||
        (company.groupVat && !HU_VAT_RE.test(company.groupVat)),
    ),
    'res.company',
    'Please enter the Hungarian VAT (and/or Group VAT) number in 12345678-1-12 format!',
    'View Company/ies',
  );
  add(
    'l10n_hu_edi_company_address_missing',
    companies.filter(companyAddressMissing),
    'res.company',
    'Please set company Country, Zip, City and Street!',
    'View Company/ies',
  );
  add(
    'l10n_hu_edi_company_not_huf',
    companies.filter((company) => !['HUF', 'EUR'].includes(company.currencyName ?? '')),
    'res.company',
    'Please use HUF or EUR as your company currency.',
    'View Company/ies',
  );
  add(
    'l10n_hu_edi_partner_bank_account_invalid',
    banks.filter((bank) => !HU_BANK_ACCOUNT_RE.test(bank.accountNumber ?? '')),
    'res.partner.bank',
    'Please set a valid recipient bank account number!',
    'View partner(s)',
  );
  add(
    'l10n_hu_edi_partner_vat_missing',
    partners.filter((partner) => partner.isCompany && !partner.vat),
    'res.partner',
    'Please set partner Tax ID on company partners!',
    'View partner(s)',
  );
  add(
    'l10n_hu_edi_partner_vat_invalid',
    partners.filter(
      (partner) =>
        partner.isCompany &&
        partner.countryCode === 'HU' &&
        ((partner.vat && !HU_VAT_RE.test(partner.vat)) ||
          (partner.groupVat && !HU_VAT_RE.test(partner.groupVat))),
    ),
    'res.partner',
    'Please enter the Hungarian VAT (and/or Group VAT) number in 12345678-1-12 format!',
    'View partner(s)',
  );
  add(
    'l10n_hu_edi_partner_address_missing',
    partners.filter(partnerAddressMissing),
    'res.partner',
    'Please set partner Country, Zip, City and Street!',
    'View partner(s)',
  );
  add(
    'l10n_hu_edi_invoice_date_not_today',
    invoices.filter((invoice) => invoice.invoiceDate !== invoice.today),
    'account.move',
    'Please set invoice date to today!',
    'View invoice(s)',
  );
  add(
    'l10n_hu_edi_invoice_chain_not_confirmed',
    chainInvoices,
    'account.move',
    'The following invoices appear to be earlier in the chain, but have not yet been sent. Please send them first.',
    'View invoice(s)',
  );
  add(
    'l10n_hu_edi_invoice_advance_not_paid',
    advanceInvoices,
    'account.move',
    'All advance invoices must be paid and sent to NAV before the final invoice is issued.',
    'View advance invoice(s)',
  );
  add(
    'l10n_hu_edi_invoice_line_not_one_vat_tax',
    notOneVatTax,
    'account.move',
    'Please set exactly one VAT tax on each invoice line!',
    'View invoice(s)',
  );
  add(
    'l10n_hu_edi_invoice_line_non_vat_taxes_misconfigured',
    taxes.filter((tax) => !tax.navTaxType && (!tax.priceInclude || !tax.includeBaseAmount)),
    'account.tax',
    "Please set any non-VAT (excise) taxes to be 'Included in Price' and 'Affects subsequent taxes'!",
    'View tax(es)',
  );
  add(
    'l10n_hu_edi_invoice_line_vat_taxes_misconfigured',
    taxes.filter((tax) => tax.navTaxType && !tax.isBaseAffected),
    'account.tax',
    "Please set any VAT taxes to be 'Affected by previous taxes'!",
    'View tax(es)',
  );
  add(
    'l10n_hu_edi_company_credentials_missing',
    companies.filter((company) => !company.hasEdiServerMode),
    'res.company',
    'Please set NAV credentials in the Accounting Settings!',
    'Open Accounting Settings',
  );

  return errors;
}
