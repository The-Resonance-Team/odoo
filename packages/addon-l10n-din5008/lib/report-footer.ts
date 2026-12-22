// Pure port of the DIN 5008 report footer content.
//
// Source: odoo-old/addons/l10n_din5008/report/din5008_report.xml:124-159
// (Odoo 20). The footer table markup, the bank recordset and the partner
// additional-identifier lookup stay in the caller: this decides the sections
// and their values.

/** The Tax ID label used when the fiscal country has no `vat_label`. */
export const DEFAULT_VAT_LABEL = 'Tax ID';

/** The label of the German commercial-register line. */
export const HRB_LABEL = 'HRB Nr';

/** A `res.partner.bank` reduced to the fields the footer prints. */
export interface BankAccountValues {
  /** `bank.bank_name`. */
  readonly bankName?: string | null;
  /** `bank.account_number` (the IBAN). */
  readonly accountNumber?: string | null;
  /** `bank.bank_bic`. */
  readonly bankBic?: string | null;
}

export interface ReportFooterInput {
  /** `company.company_details`. */
  readonly companyDetails?: string | null;
  /** `company.report_footer`. */
  readonly reportFooter?: string | null;
  /** `company.vat`. */
  readonly vat?: string | null;
  /** `company.account_fiscal_country_id.vat_label`. */
  readonly vatLabel?: string | null;
  /** `forced_vat` from the rendering context. */
  readonly forcedVat?: string | null;
  /** `company.partner_id._get_additional_identifier('DE_HRB')`. */
  readonly hrbNumber?: string | null;
  /** `company.partner_id.bank_ids`, in record order. */
  readonly bankAccounts?: readonly BankAccountValues[] | null;
}

/** A labelled footer line. */
export interface FooterLine {
  readonly label: string;
  readonly value: string;
}

export interface ReportFooterSections {
  readonly companyDetails: string | null;
  readonly reportFooter: string | null;
  readonly vatLine: FooterLine | null;
  readonly hrbLine: FooterLine | null;
  /** `bank_ids[:2]`: the layout renders at most two accounts. */
  readonly bankAccounts: readonly BankAccountValues[];
}

/**
 * The four footer columns (din5008_report.xml:124-159): company details,
 * report footer, VAT (forced VAT wins) with the HRB number, and the first two
 * bank accounts. Empty HTML fields and unset values render nothing.
 */
export function reportFooterSections(input: ReportFooterInput): ReportFooterSections {
  return {
    companyDetails: input.companyDetails || null,
    reportFooter: input.reportFooter || null,
    vatLine: input.vat
      ? { label: input.vatLabel || DEFAULT_VAT_LABEL, value: input.forcedVat || input.vat }
      : null,
    hrbLine: input.hrbNumber ? { label: HRB_LABEL, value: input.hrbNumber } : null,
    bankAccounts: (input.bankAccounts ?? []).slice(0, 2),
  };
}
