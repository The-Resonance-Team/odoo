// pos.order and POS frontend decisions for Saudi e-invoicing.
//
// Source: odoo-old/addons/l10n_sa_edi_pos/models/pos_order.py:10-45 and
// static/src/overrides/models/pos_order.js:8-68 (Odoo 20 @ 67611077d3ee).
// Recordsets, computes, RPC calls and writes stay in the caller: these
// functions decide field values and whether an action runs.

import { SA_COUNTRY_CODE } from './company';
import type { SettleLineFlags } from './settle';
import { hasSettleOrDepositLine } from './settle';
import type { EdiState, Id, ZatcaAlertLike } from './types';
import { isNotLegal } from './zatca';

/** Inputs of `isInvoiceMandatoryForSA` (pos_order.js:19-23). */
export interface InvoiceMandatoryInput {
  readonly isSaCompany: boolean;
  /** `order.is_settlement()` (pos_settle_due). */
  readonly isSettlement: boolean;
  /** `order.uiState?.is_settling_account`. */
  readonly isSettlingAccount: boolean | null | undefined;
}

/**
 * `isInvoiceMandatoryForSA` (pos_order.js:19-23): ZATCA requires an invoice
 * for a Saudi company, except for a settlement order or while settling an
 * account. A missing `uiState` is not settling.
 */
export function isInvoiceMandatoryForSa(input: InvoiceMandatoryInput): boolean {
  return input.isSaCompany && !input.isSettlement && !input.isSettlingAccount;
}

/**
 * `setup` (pos_order.js:8-13): an invoice-mandatory order starts with
 * `to_invoice` forced to true; otherwise the existing value stays.
 */
export function initialToInvoice(mandatory: boolean, current: boolean): boolean {
  return mandatory ? true : current;
}

/**
 * `isToInvoice` (pos_order.js:25-30): an invoice-mandatory order always
 * answers true, bypassing the base method; other orders keep the base answer.
 */
export function isToInvoice(mandatory: boolean, baseValue: boolean): boolean {
  return mandatory ? true : baseValue;
}

/** The decision of `setToInvoice` (pos_order.js:31-38). */
export interface ToInvoicePlan {
  /** `this.assertEditable()` runs before the forced write. */
  readonly assertEditable: boolean;
  /** The forced value, or null when the base setter handles the request. */
  readonly forcedToInvoice: boolean | null;
}

/**
 * `setToInvoice` (pos_order.js:31-38): an invoice-mandatory order asserts the
 * order is editable and forces `to_invoice = true`; otherwise the base setter
 * runs with the requested value.
 */
export function toInvoicePlan(mandatory: boolean): ToInvoicePlan {
  return mandatory
    ? { assertEditable: true, forcedToInvoice: true }
    : { assertEditable: false, forcedToInvoice: null };
}

/**
 * `setPartner` (pos_order.js:40-50): after the base setter, a Saudi order
 * that is not invoice-mandatory (a settlement) turns invoicing off again.
 * Returns whether the caller must call `setToInvoice(false)`.
 */
export function partnerChangeForcesNoInvoice(input: {
  readonly isSaCompany: boolean;
  readonly mandatory: boolean;
}): boolean {
  return input.isSaCompany && !input.mandatory;
}

/**
 * `generateQrcode` (pos_order.js:59-64): the ZATCA QR is generated only for a
 * Saudi company whose document is legal. Rendering the data URL is out of
 * scope; only the decision is ported.
 */
export function shouldGenerateQrCode(input: {
  readonly isSaCompany: boolean;
  readonly qrCodeStr: string | null | undefined;
  readonly ediState: EdiState;
}): boolean {
  return input.isSaCompany && !isNotLegal(input.qrCodeStr, input.ediState);
}

/**
 * `l10n_sa_alerts` getter (pos_order.js:66-68): the alerts loaded on the
 * linked account move, or an empty list when there is no move or no alerts.
 */
export function saAlerts(
  accountMove:
    | {
        readonly _l10n_sa_alerts?: readonly ZatcaAlertLike[] | null;
      }
    | null
    | undefined,
): readonly ZatcaAlertLike[] {
  return accountMove?._l10n_sa_alerts || [];
}

/** Inputs of `_l10n_sa_is_phase_2_applicable` (pos_order.py:20-23). */
export interface SaPosPhase2Input {
  /** `_l10n_sa_is_phase_1_applicable()` (l10n_sa). */
  readonly phase1Applicable: boolean;
  /** `order.state`: draft, cancel, paid or done. */
  readonly state: string;
  /** `journal_id._l10n_sa_ready_to_submit_einvoices()` (l10n_sa_edi). */
  readonly journalReadyToSubmit: boolean;
  /** `order.l10n_sa_edi_document_id` is set. */
  readonly hasEdiDocument: boolean;
  /** The method argument; Odoo defaults it to true. */
  readonly checkDocument?: boolean;
}

/**
 * `_l10n_sa_is_phase_2_applicable` (pos_order.py:20-23): phase 1 applies, the
 * order is paid or done, its journal is onboarded, and the EDI document exists
 * unless the caller skips that check. The phase-1 and journal checks belong to
 * `l10n_sa` and `l10n_sa_edi`; they are inputs here.
 */
export function isSaPosPhase2Applicable(input: SaPosPhase2Input): boolean {
  return (
    input.phase1Applicable &&
    (input.state === 'done' || input.state === 'paid') &&
    input.journalReadyToSubmit &&
    (input.hasEdiDocument || input.checkDocument === false)
  );
}

/**
 * `_generate_pos_order_invoice` (pos_order.py:29-45): when the PDF is
 * deferred (`generate_pdf` false) for a Saudi company, Odoo restores the ZATCA
 * EDI processing that `super()` skipped and leaves the PDF for on-demand
 * generation. Returns whether that restore branch runs.
 */
export function restoreZatcaAfterInvoice(
  generatePdf: boolean,
  companyCountryCode: string | null | undefined,
): boolean {
  return !generatePdf && companyCountryCode === SA_COUNTRY_CODE;
}

/**
 * `orders_needing_invoice` (pos_order.py:37): orders that had no account move
 * before the inherited invoicing ran.
 */
export function orderNeedsInvoice(accountMoveId: Id | null | undefined): boolean {
  return !accountMoveId;
}

/**
 * `_generate_pos_order_invoice` (pos_order.py:40-43): after the invoice is
 * created, ZATCA is posted synchronously only when the invoice exists, is
 * phase-2 applicable and has no alerts. The document post itself
 * (`_l10n_sa_post_zatca_edi(False)`) is out of scope.
 */
export function shouldPostZatcaEdi(input: {
  readonly invoiceExists: boolean;
  readonly phase2Applicable: boolean;
  readonly hasAlerts: boolean;
}): boolean {
  return input.invoiceExists && input.phase2Applicable && !input.hasAlerts;
}

/**
 * `_is_settle_or_deposit_order` (pos_order.py:10-18): see
 * `hasSettleOrDepositLine`; the order's line flags and the pos_settle_due
 * capability are the inputs.
 */
export function isSettleOrDepositOrder(input: SettleLineFlags): boolean {
  return hasSettleOrDepositLine(input);
}
