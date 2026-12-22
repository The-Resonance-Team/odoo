// Pure ports of the French e-invoicing profile and mandatory-note decisions.
// Source: odoo-old/addons/l10n_fr_pdp/models/account_edi_common.py:6,22-76
//         odoo-old/addons/l10n_fr_pdp/models/account_edi_xml_ubl_21_fr.py:12
//         odoo-old/addons/l10n_fr_pdp/models/account_move.py:285-302

/** Payment states that make an invoice "already paid" for the CII profile. */
export const PAID_STATES: ReadonlySet<string> = new Set(['paid', 'in_payment', 'reversed']);

/**
 * The UBL builder's narrower paid set (account_edi_xml_ubl_21_fr.py:12): a
 * reversed invoice is not paid there, unlike the CII set above.
 */
export const UBL_PAID_STATES: ReadonlySet<string> = new Set(['in_payment', 'paid']);

export interface ProfileIdInput {
  /** tax_scope of every invoice-line tax (a set in Odoo). */
  readonly taxScopes: readonly (string | null | undefined)[];
  /** currency.is_zero(invoice.amount_residual) */
  readonly amountResidualIsZero: boolean;
  readonly paymentState: string | null | undefined;
  readonly isDownpayment: boolean;
  readonly hasDownpaymentLines: boolean;
}

/**
 * _l10n_fr_pdp_get_profile_id (account_edi_common.py:43-76): the Cadre
 * (billing mode) code. The scope is B by default, M for goods and services and
 * S for services only; the number is 2 when already paid, 4 after a
 * downpayment, 1 otherwise.
 */
export function getProfileId(input: ProfileIdInput): string {
  const taxScopes = new Set(input.taxScopes);
  let profileScope = 'B';
  if (taxScopes.has('service') && taxScopes.has('consu')) {
    profileScope = 'M';
  } else if (taxScopes.has('service')) {
    profileScope = 'S';
  }

  let profileNumber = '1';
  if (
    input.amountResidualIsZero &&
    input.paymentState != null &&
    PAID_STATES.has(input.paymentState)
  ) {
    profileNumber = '2';
  } else if (!input.isDownpayment && input.hasDownpaymentLines) {
    profileNumber = '4';
  }
  return `${profileScope}${profileNumber}`;
}

/** [BR-FR-05] flat-rate collection-fee note. */
export const FR_PMT_NOTE =
  'In the event of late payment, a flat-rate fee of €40 for collection costs will be charged (Articles L.441-10 and D.441-5 of the Code de commerce).';

/** [BR-FR-05] late-payment interest note. */
export const FR_PMD_NOTE =
  'Late payment penalties at an annual rate of 10% are applied if the payment is made after the due date.';

/** [BR-FR-05] note used when the payment term grants no early-payment discount. */
export const FR_AAB_NO_DISCOUNT_NOTE = 'No discount for early payment.';

/** [BR-FR-CO-14] note for members of a Single Taxpayer Group. */
export const FR_TXD_TAX_UNIT_NOTE = 'MEMBRE_ASSUJETTI_UNIQUE';

export interface DefaultNotesInput {
  /** company._peppol_is_french_company() */
  readonly isFrenchCompany: boolean;
  /** html2plaintext(invoice_payment_term_id.note), resolved by the caller. */
  readonly paymentTermNotePlaintext: string | null | undefined;
  readonly earlyDiscount: boolean;
  /** Whether the company belongs to an account.tax.unit. */
  readonly hasTaxUnit: boolean;
}

/**
 * _get_default_notes (account_edi_common.py:22-41) and
 * _l10n_fr_pdp_get_default_notes (account_move.py:285-302): the mandatory
 * French notes, keyed by their code. They are only added for French
 * companies. html2plaintext is an input here: the caller resolves the payment
 * term note.
 */
export function getDefaultNotes(input: DefaultNotesInput): Record<string, string> {
  if (!input.isFrenchCompany) {
    return {};
  }
  const notes: Record<string, string> = {
    PMT: FR_PMT_NOTE,
    PMD: FR_PMD_NOTE,
    AAB: input.earlyDiscount ? (input.paymentTermNotePlaintext ?? '') : FR_AAB_NO_DISCOUNT_NOTE,
  };
  if (input.hasTaxUnit) {
    notes.TXD = FR_TXD_TAX_UNIT_NOTE;
  }
  return notes;
}
