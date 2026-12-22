/**
 * ECPay applicability and file decisions of the send-and-print flow.
 *
 * l10n_tw_edi_ecpay/models/account_move_send.py:12-73 and :80-129. The
 * attachments, the commits and the HTTP calls are out of scope.
 */

import type { EcpayCompanyConfig } from './company';
import { isEcpayEnabled } from './company';

export type EcpayExtraEdiKey = 'tw_ecpay_send' | 'tw_ecpay_issue_allowance';

/** One move reduced to the values the applicability decisions read. */
export interface TwEdiMoveInput {
  readonly moveType: string;
  readonly state: string;
  readonly hasDebitOriginField: boolean;
  readonly debitOriginId?: number | false;
  readonly fiscalCountryCode?: string | false;
  readonly ediState?: string | false;
  readonly hasReversedEntry: boolean;
  readonly reversedEntryEcpayInvoiceId?: string | false;
  readonly refundInvoiceNumber?: string | false;
  readonly refundState?: string | false;
  readonly company: EcpayCompanyConfig;
}

/** account_move_send.py:12-18 `_is_tw_edi_applicable`. */
export function isTwEdiApplicable(move: TwEdiMoveInput): boolean {
  return (
    move.moveType === 'out_invoice' &&
    (!move.hasDebitOriginField || !move.debitOriginId) &&
    move.state === 'posted' &&
    move.fiscalCountryCode === 'TW' &&
    !move.ediState &&
    isEcpayEnabled(move.company)
  );
}

/** account_move_send.py:21-29 `_is_tw_edi_issue_allowance_applicable`. */
export function isTwEdiIssueAllowanceApplicable(move: TwEdiMoveInput): boolean {
  return (
    move.moveType === 'out_refund' &&
    move.state === 'posted' &&
    move.fiscalCountryCode === 'TW' &&
    move.hasReversedEntry &&
    Boolean(move.reversedEntryEcpayInvoiceId) &&
    !move.refundInvoiceNumber &&
    !move.refundState &&
    isEcpayEnabled(move.company)
  );
}

export interface ExtraEdiDefinition {
  readonly label: string;
  readonly isApplicable: (move: TwEdiMoveInput) => boolean;
}

/**
 * account_move_send.py:31-39 `_get_all_extra_edis`: the two ECPay entries.
 * Odoo merges them into the account super() dict; that merge is the caller's.
 */
export function extraEdiDefinitions(): Record<EcpayExtraEdiKey, ExtraEdiDefinition> {
  return {
    tw_ecpay_send: { label: 'Send to Ecpay', isApplicable: isTwEdiApplicable },
    tw_ecpay_issue_allowance: {
      label: 'Send to Ecpay (Issue Allowance)',
      isApplicable: isTwEdiIssueAllowanceApplicable,
    },
  };
}

export interface EcpayFileNeedInput {
  readonly invoiceEdiFormat?: string | false;
  readonly sendingMethods: readonly string[];
  readonly ecpayEnabled: boolean;
  readonly extraEdis: readonly string[];
}

/**
 * account_move_send.py:47-53: a file is needed when the EDI format is ECPay
 * (or the manual sending method is used) and ECPay is configured, or when
 * one of the two ECPay extra EDIs is selected.
 */
export function needEcpayFile(input: EcpayFileNeedInput): boolean {
  return (
    ((input.invoiceEdiFormat === 'tw_ecpay' || input.sendingMethods.includes('manual')) &&
      input.ecpayEnabled) ||
    input.extraEdis.includes('tw_ecpay_send') ||
    input.extraEdis.includes('tw_ecpay_issue_allowance')
  );
}

/** account_move_send.py:60, :63: the `/` of the move name becomes `_`. */
export function ecpayAttachmentName(invoiceName: string, kind: 'invoice' | 'allowance'): string {
  const base = invoiceName.replaceAll('/', '_');
  return kind === 'invoice' ? `${base}_ecpay.json` : `${base}_ecpay_issue_allowance.json`;
}

export interface EcpayAttachment {
  readonly name: string;
  readonly raw: string;
  readonly mimetype: 'application/json';
  readonly resModel: string;
  readonly resId: number;
  readonly resField: 'l10n_tw_edi_file';
}

export interface EcpayAttachmentInput {
  readonly needFile: boolean;
  readonly extraEdis: readonly string[];
  readonly invoiceName: string;
  readonly resModel: string;
  readonly resId: number;
  readonly invoiceJson?: object;
  readonly allowanceJson?: object;
}

/**
 * account_move_send.py:54-71: with a needed file but neither ECPay extra EDI
 * selected, Odoo still creates an attachment with an empty name and `{}`
 * content; that quirk is kept. `raw` is Python `json.dumps` in Odoo; the
 * rewrite stores compact `JSON.stringify` text (same document).
 */
export function ecpayAttachment(input: EcpayAttachmentInput): EcpayAttachment | null {
  if (!input.needFile) {
    return null;
  }
  let name = '';
  let json: object = {};
  if (input.extraEdis.includes('tw_ecpay_send')) {
    json = input.invoiceJson ?? {};
    name = ecpayAttachmentName(input.invoiceName, 'invoice');
  } else if (input.extraEdis.includes('tw_ecpay_issue_allowance')) {
    json = input.allowanceJson ?? {};
    name = ecpayAttachmentName(input.invoiceName, 'allowance');
  }
  return {
    name,
    raw: JSON.stringify(json),
    mimetype: 'application/json',
    resModel: input.resModel,
    resId: input.resId,
    resField: 'l10n_tw_edi_file',
  };
}

export type EcpayJsonSource = 'attachment' | 'invoice-file' | 'regenerate';

/** account_move_send.py:86-95: where the JSON to send comes from. */
export function ecpayJsonSource(input: {
  readonly hasAttachment: boolean;
  readonly hasInvoiceFile: boolean;
}): EcpayJsonSource {
  if (input.hasAttachment) {
    return 'attachment';
  }
  if (input.hasInvoiceFile) {
    return 'invoice-file';
  }
  return 'regenerate';
}

/** account_move_send.py:99-110: the error title per extra EDI. */
export function ecpayWebServiceErrorTitle(key: EcpayExtraEdiKey): string {
  return key === 'tw_ecpay_send'
    ? 'Error when sending the invoices to ECPay.'
    : 'Error when sending the allowances to ECPay.';
}

/**
 * account_move_send.py:119-127: after rendering, the invoice info is fetched
 * again only for a sent invoice.
 */
export function shouldRefreshEcpayInfo(input: {
  readonly extraEdis: readonly string[];
  readonly ediState?: string | false;
}): boolean {
  return input.extraEdis.includes('tw_ecpay_send') && input.ediState === 'invoiced';
}

/** account_move_send.py:122: the error title of the info refresh. */
export const ECPAY_INFO_ERROR_TITLE = 'Error when getting the invoice data from ECPay.';
