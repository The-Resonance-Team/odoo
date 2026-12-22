// Pure ZATCA document and move decisions, split from submission state.
// Source: odoo-old/addons/l10n_sa_edi/models/account_move.py
//   _l10n_sa_is_phase_2_applicable :36-39
//   _compute_show_reset_to_draft_button :169-180
//   button_draft :188-212
//   _is_l10n_sa_eligibile_invoice :232-234
//   _l10n_sa_is_legal :236-244
//   _prepare_tax_lines_for_taxes_computation :260-267
// and odoo-old/addons/l10n_sa_edi/models/account_move_send.py:32-37,
// zatca_mixin.py:19-28 and account_journal.py:370-381.

import type { ZatcaDocumentState } from './submission';

/** _l10n_sa_is_phase_2_applicable (account_move.py:36-39). */
export function phase2Applicable(input: {
  readonly phase1Applicable: boolean;
  readonly isSaleDocument: boolean;
  readonly state: string;
  readonly journalReady: boolean;
  readonly hasDocument: boolean;
  readonly checkDocument: boolean;
}): boolean {
  return (
    input.phase1Applicable &&
    input.isSaleDocument &&
    input.state === 'posted' &&
    input.journalReady &&
    (input.hasDocument || !input.checkDocument)
  );
}

/** _is_sa_edi_testing_applicable (account_move_send.py:32-34). */
export function saEdiTestingApplicable(input: {
  readonly phase2: boolean;
  readonly apiMode: string;
  readonly ediState: string | null | undefined;
  readonly invoiceType: string | null | undefined;
}): boolean {
  return (
    input.phase2 &&
    input.apiMode !== 'prod' &&
    input.ediState !== 'accepted' &&
    input.ediState !== 'warning' &&
    Boolean(input.invoiceType)
  );
}

/** _is_sa_edi_production_applicable (account_move_send.py:36-37). */
export function saEdiProductionApplicable(input: {
  readonly phase2: boolean;
  readonly apiMode: string;
  readonly ediState: string | null | undefined;
  readonly invoiceType: string | null | undefined;
}): boolean {
  return (
    input.phase2 &&
    input.apiMode === 'prod' &&
    input.ediState !== 'accepted' &&
    input.ediState !== 'warning' &&
    Boolean(input.invoiceType)
  );
}

/** _is_l10n_sa_eligibile_invoice (account_move.py:232-234). */
export function eligibleInvoice(input: {
  readonly isInvoice: boolean;
  readonly confirmationDatetime: Date | string | null | undefined;
  readonly countryCode: string | null | undefined;
}): boolean {
  return input.isInvoice && Boolean(input.confirmationDatetime) && input.countryCode === 'SA';
}

/** _l10n_sa_is_legal (account_move.py:236-244). */
export function isLegal(input: {
  readonly baseResult: boolean;
  readonly companyCountryCode: string | null | undefined;
  readonly hasDocument: boolean;
  readonly ediState: string | null | undefined;
}): boolean {
  return (
    input.baseResult ||
    (input.companyCountryCode === 'SA' &&
      input.hasDocument &&
      (input.ediState === 'accepted' || input.ediState === 'warning'))
  );
}

/**
 * _compute_show_reset_to_draft_button (account_move.py:169-180): hidden once
 * in the chain in production, or when the document is not in the chain (e.g.
 * timed out). An absent document counts as in chain, like an empty recordset.
 */
export function showResetToDraftButton(input: {
  readonly chainIndex: number;
  readonly isProduction: boolean;
  readonly documentInChain: boolean;
}): boolean {
  return !(input.chainIndex && (input.isProduction || !input.documentInChain));
}

/** button_draft (account_move.py:188-212): the refusal message, or null. */
export const ZATCA_VALIDATED_DOCUMENT_ERROR =
  'The Invoice(s) are linked to a validated EDI document and cannot be modified according to ZATCA rules';

export function buttonDraftRefusal(hasProductionDocument: boolean): string | null {
  return hasProductionDocument ? ZATCA_VALIDATED_DOCUMENT_ERROR : null;
}

/** _prepare_tax_lines_for_taxes_computation (account_move.py:260-267). */
export function prepareTaxLinesDecision(input: {
  readonly countryCode: string;
  readonly isDownpayment: boolean;
  readonly hasDownpaymentLines: boolean;
}): 'skip' | 'default' {
  return input.countryCode === 'SA' && !input.isDownpayment && input.hasDownpaymentLines
    ? 'skip'
    : 'default';
}

/** _compute_content (l10n_sa_edi_document.py:58-63): accepted documents read their attachment, others regenerate. */
export function documentContentSource(input: {
  readonly state: ZatcaDocumentState;
  readonly hasAttachment: boolean;
}): 'attachment' | 'generated' {
  const accepted = input.state === 'accepted' || input.state === 'warning';
  return accepted && input.hasAttachment ? 'attachment' : 'generated';
}

/** _compute_qr_code_str (zatca_mixin.py:24-28): a rejected document has no QR code. */
export function qrCodeAllowed(ediState: string | null | undefined): boolean {
  return ediState !== 'rejected';
}

/** _compute_l10n_sa_is_test (zatca_mixin.py:19-22): all logs are test logs; no logs is true. */
export function isTestDocument(logsIsTest: readonly boolean[]): boolean {
  return logsIsTest.every((isTest) => isTest);
}

/** _l10n_sa_edi_icv_onboarding (account_journal.py:370-381): reset or create the chain, then post a message. */
export function icvOnboardingPlan(hasChainSequence: boolean): {
  readonly resetSequence: boolean;
  readonly createSequence: boolean;
  readonly message: string;
} {
  return hasChainSequence
    ? {
        resetSequence: true,
        createSequence: false,
        message: 'Journal re-onboarded with ZATCA successfully',
      }
    : {
        resetSequence: false,
        createSequence: true,
        message: 'Journal onboarded with ZATCA successfully',
      };
}
