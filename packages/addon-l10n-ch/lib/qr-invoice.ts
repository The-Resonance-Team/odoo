// Pure port of the Swiss QR invoice decisions and wizard planning.
// Sources: odoo-old/addons/l10n_ch/models/account_invoice.py
// (_compute_l10n_ch_qr_is_valid :18-43, l10n_ch_action_print_qr :103-120,
// _l10n_ch_dispatch_invoices_to_print :122-127) and
// odoo-old/addons/l10n_ch/wizard/qr_invoice_wizard.py (:24-53, :62-93).
// Plain values only: no ORM, recordsets or database.

import { isQrReference } from './qr-bill';
import { swissQrErrorMessages, type SwissQrCheckPartner } from './qr-checks';

/** The bank account values the QR validity reads. */
export interface SwissInvoiceBank {
  readonly accountType?: string | null;
  readonly accountNumber?: string | null;
  readonly qrIban?: string | null;
}

/** Inputs of _compute_l10n_ch_qr_is_valid (account_invoice.py:18-43). */
export interface SwissInvoiceQrInput {
  readonly moveType: string;
  readonly state: string;
  readonly paymentReference?: string | null;
  readonly partnerBank?: SwissInvoiceBank | null;
  readonly debtor?: SwissQrCheckPartner | null;
  readonly currencyName?: string | null;
  readonly companyFiscalCountryCode?: string | null;
}

/**
 * Whether an invoice can be printed with a Swiss QR code
 * (_compute_l10n_ch_qr_is_valid, account_invoice.py:18-43).
 *
 * Valid when it is a customer invoice, the QR error messages are empty, a
 * QR-IBAN (if any) is paired with a posted invoice carrying a QR-reference,
 * and either the company is Swiss or the receivable account itself is a
 * Swiss QR-IBAN.
 */
export function isSwissInvoiceQrValid(input: SwissInvoiceQrInput): boolean {
  const bank = input.partnerBank;
  const errors = swissQrErrorMessages({
    accountType: bank?.accountType,
    debtor: input.debtor,
    currencyName: input.currencyName,
  });
  if (input.moveType !== 'out_invoice' || errors) return false;
  if (bank?.qrIban && !(input.state === 'posted' && isQrReference(input.paymentReference))) {
    return false;
  }
  if (input.companyFiscalCountryCode === 'CH') return true;
  const iban = (bank?.accountNumber ?? '').replace(/ /g, '');
  if (bank?.accountType !== 'iban' || !iban.startsWith('CH')) return false;
  const iid = iban.slice(4, 9);
  return /^[0-9]+$/.test(iid) && Number(iid) >= 30000 && Number(iid) <= 31999;
}

/** Split invoices into QR-printable and classic ones (account_invoice.py:122-127). */
export interface SwissQrDispatch<T> {
  readonly qr: T[];
  readonly classic: T[];
}

export function dispatchInvoicesToPrint<T extends { readonly qrValid?: boolean }>(
  invoices: readonly T[],
): SwissQrDispatch<T> {
  return {
    qr: invoices.filter((invoice) => Boolean(invoice.qrValid)),
    classic: invoices.filter((invoice) => !invoice.qrValid),
  };
}

/** The decision of l10n_ch_action_print_qr (account_invoice.py:103-120). */
export type SwissQrPrintAction =
  | { readonly kind: 'error'; readonly message: string }
  | {
      readonly kind: 'wizard';
      readonly name: string;
      readonly context: { readonly activeIds: number[] };
    }
  | { readonly kind: 'report'; readonly report: 'account.account_invoices' };

/**
 * Plan the QR print action for a set of invoices
 * (l10n_ch_action_print_qr, account_invoice.py:103-120).
 *
 * Non-customer invoices are an error; any QR-invalid invoice opens the
 * wizard; otherwise Odoo prints account.account_invoices.
 */
export function planSwissQrPrint(
  invoices: readonly {
    readonly id: number;
    readonly moveType: string;
    readonly qrValid?: boolean;
  }[],
): SwissQrPrintAction {
  if (invoices.some((invoice) => invoice.moveType !== 'out_invoice')) {
    return { kind: 'error', message: 'Only customers invoices can be QR-printed.' };
  }
  if (invoices.some((invoice) => !invoice.qrValid)) {
    return {
      kind: 'wizard',
      name: 'Some invoices could not be printed in the QR format',
      context: { activeIds: invoices.map((invoice) => invoice.id) },
    };
  }
  return { kind: 'report', report: 'account.account_invoices' };
}

/**
 * The sentence describing how many invoices print in one format
 * (determine_invoices_text, qr_invoice_wizard.py:28-36).
 */
export function determineInvoicesText(nbInv: number, invFormat: string): string {
  if (nbInv === 0) return `No invoice could be printed in the ${invFormat} format.`;
  if (nbInv === 1) return `One invoice could be printed in the ${invFormat} format.`;
  return `${nbInv} invoices could be printed in the ${invFormat} format.`;
}

/** Wizard values computed by default_get (qr_invoice_wizard.py:24-53). */
export interface SwissQrWizardValues {
  readonly nbQrInv: number;
  readonly nbClassicInv: number;
  readonly qrInvText: string;
  readonly classicInvText: string;
}

/** A wizard plan or the UserError message Odoo would raise. */
export type SwissQrWizardPlan =
  | { readonly ok: true; readonly values: SwissQrWizardValues }
  | { readonly ok: false; readonly message: string };

/**
 * Plan the QR invoice wizard values (default_get, qr_invoice_wizard.py:24-53).
 *
 * Odoo refuses an empty selection and a selection whose invoices do not all
 * belong to one Swiss company.
 */
export function planSwissQrInvoiceWizard(input: {
  readonly activeIds?: readonly number[] | null;
  readonly qrCount: number;
  readonly classicCount: number;
  readonly companyCount: number;
  readonly companyCountryCode?: string | null;
}): SwissQrWizardPlan {
  if (!input.activeIds || input.activeIds.length === 0) {
    return { ok: false, message: 'No invoice was found to be printed.' };
  }
  if (input.companyCount !== 1 || input.companyCountryCode !== 'CH') {
    return {
      ok: false,
      message: 'All selected invoices must belong to the same Switzerland company',
    };
  }
  return {
    ok: true,
    values: {
      nbQrInv: input.qrCount,
      nbClassicInv: input.classicCount,
      qrInvText: determineInvoicesText(input.qrCount, 'QR'),
      classicInvText: determineInvoicesText(input.classicCount, 'classic'),
    },
  };
}

/** The window action of action_view_faulty_invoices (qr_invoice_wizard.py:62-93). */
export interface SwissQrFaultyInvoicesAction {
  readonly name: 'Invalid Invoices';
  readonly type: 'ir.actions.act_window';
  readonly resModel: 'account.move';
  readonly context: { readonly create: false };
  readonly viewMode: 'form' | 'list';
  readonly resId?: number;
  readonly domain?: readonly (readonly [string, string, number[]])[];
}

/**
 * The faulty-invoice action (action_view_faulty_invoices, qr_invoice_wizard.py:62-93):
 * one invoice opens its form, several open a filtered list.
 */
export function faultyInvoicesAction(faultyIds: readonly number[]): SwissQrFaultyInvoicesAction {
  const base = {
    name: 'Invalid Invoices',
    type: 'ir.actions.act_window',
    resModel: 'account.move',
    context: { create: false },
  } as const;
  if (faultyIds.length === 1) {
    return { ...base, viewMode: 'form', resId: faultyIds[0] };
  }
  return { ...base, viewMode: 'list', domain: [['id', 'in', [...faultyIds]]] };
}
