// Small state and applicability decisions of the PK e-invoicing.
// Source: odoo-old/addons/l10n_pk_edi/ at Odoo 20 commit 67611077d3ee, each
// function's doc comment names its file and lines. They take plain values: no
// recordset, config parameter or wizard is read here.

export type PkEdiStatus = 'to_send' | 'sent' | 'failed' | 'sent_test';

/**
 * _l10n_pk_edi_is_test_mode (models/res_company.py:50-52): the
 * 'l10n_pk_edi.mode' system parameter, default 'production', decides.
 */
export function pkIsTestMode(mode: string | false | null | undefined): boolean {
  return (mode ?? 'production') === 'test';
}

export interface PkAuthTokenInput {
  readonly testMode: boolean;
  readonly testToken: string | false | null;
  readonly productionToken: string | false | null;
}

/**
 * _get_l10n_pk_edi_auth_token (models/res_company.py:54-56): the test token in
 * test mode, the production token otherwise.
 */
export function pkAuthToken(input: PkAuthTokenInput): string | false | null {
  return input.testMode ? input.testToken : input.productionToken;
}

export interface PkDefaultEnableInput {
  /** `move.state`. */
  readonly state: string;
  /** `move.country_code`. */
  readonly countryCode: string | false | null;
  readonly companyEdiEnabled: boolean;
  /** `move._get_l10n_pk_edi_invoice_type()`; '' is not eligible. */
  readonly invoiceType: string;
  readonly status: PkEdiStatus | false | null;
}

/**
 * _l10n_pk_edi_default_enable (models/account_move.py:141-156): a posted PK
 * invoice of an e-invoicing company, of an e-invoice type, still to send or
 * previously failed.
 */
export function pkDefaultEnable(input: PkDefaultEnableInput): boolean {
  return (
    input.state === 'posted' &&
    input.countryCode === 'PK' &&
    input.companyEdiEnabled &&
    Boolean(input.invoiceType) &&
    (input.status === 'to_send' || input.status === 'failed')
  );
}

/**
 * _is_l10n_pk_edi_applicable / _is_l10n_pk_edi_test_applicable
 * (models/account_move_send.py:8-15): the same eligibility, split by mode.
 */
export function pkEdiApplicability(
  defaultEnable: boolean,
  testMode: boolean,
): { readonly l10n_pk_edi: boolean; readonly l10n_pk_edi_test: boolean } {
  return { l10n_pk_edi: defaultEnable && !testMode, l10n_pk_edi_test: defaultEnable && testMode };
}

/**
 * _compute_show_reset_to_draft_button, PK half (models/account_move.py:65-81):
 * for a PK company's move already showing the button, a sent_test move keeps it
 * only in test mode or while FBR assigned no reference. Any other status or a
 * non-PK company leaves the super value untouched.
 */
export function pkShowResetToDraft(
  baseShow: boolean,
  fiscalCountryCode: string | false | null,
  status: PkEdiStatus | false | null,
  testMode: boolean,
  reference: string | false | null,
): boolean {
  if (!baseShow || fiscalCountryCode !== 'PK' || status !== 'sent_test') {
    return baseShow;
  }
  return testMode || !reference;
}

/** button_draft (models/account_move.py:59-63): going back to draft resets the status. */
export function pkStatusAfterDraft(): PkEdiStatus {
  return 'to_send';
}

/**
 * _l10n_pk_edi_send success half (models/account_move.py:395-398): a production
 * send is 'sent', a sandbox send 'sent_test'.
 */
export function pkStatusAfterSend(isProduction: boolean): PkEdiStatus {
  return isProduction ? 'sent' : 'sent_test';
}

/**
 * account.debit.note._prepare_default_values (wizard/account_debit_note.py:7-12):
 * a PK debit note with a reason carries it as the refund reason. Odoo's key is
 * l10n_pk_edi_refund_reason; the port names it refundReason. The base values are
 * passed through untouched.
 */
export function pkDebitNoteValues<T extends object>(
  baseValues: T,
  countryCode: string | false | null,
  reason: string | false | null,
): T & { refundReason?: string } {
  if (countryCode === 'PK' && reason) {
    return { ...baseValues, refundReason: reason };
  }
  return { ...baseValues };
}

export interface PkProductEdiDefaults<TId> {
  readonly saleType: string;
  readonly sroId: TId | null;
  readonly sroItemId: TId | null;
}

/**
 * _compute_l10n_pk_edi_from_product (models/account_move_line.py:37-44): on a
 * PK move line still in draft the three EDI fields take the product's values
 * (even when those are empty). Null means "leave the line unchanged", which is
 * what the Odoo compute does outside that condition.
 */
export function pkLineProductDefaults<TId>(
  countryCode: string | false | null,
  parentState: string,
  product: PkProductEdiDefaults<TId>,
): PkProductEdiDefaults<TId> | null {
  if (countryCode !== 'PK' || parentState !== 'draft') {
    return null;
  }
  return {
    saleType: product.saleType,
    sroId: product.sroId,
    sroItemId: product.sroItemId,
  };
}

/**
 * _compute_l10n_pk_edi_enable (models/res_partner.py:19-26): a partner's own
 * company decides when it has one, otherwise the current company does.
 */
export function pkPartnerEdiEnabled(
  partnerCompany: { readonly enabled: boolean } | null,
  currentCompanyEnabled: boolean,
): boolean {
  return partnerCompany ? partnerCompany.enabled : currentCompanyEnabled;
}
