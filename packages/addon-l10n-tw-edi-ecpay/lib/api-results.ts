/**
 * ECPay API response mappings.
 *
 * The request/response transport (utils.py:51-106) is out of scope; these
 * functions turn a decoded response into the decisions and write values Odoo
 * uses. Odoo compares `int(response["RtnCode"])`, so codes are compared
 * numerically here too.
 */

import { transferTime } from './time';

export interface EcpayApiResponse {
  readonly RtnCode?: number | string;
  readonly RtnMsg?: string;
  readonly [key: string]: unknown;
}

export interface BuyerCreationResponse extends EcpayApiResponse {}

export interface IssueInvoiceResponse extends EcpayApiResponse {
  readonly InvoiceNumber?: string;
  readonly InvoiceNo?: string;
  readonly InvoiceDate?: string;
}

export interface InvoiceInfoResponse extends EcpayApiResponse {
  readonly RtnData?: { readonly Invalid_Status?: string | number };
  readonly IIS_Invalid_Status?: string | number;
}

export interface InvalidateResponse extends EcpayApiResponse {}

export interface AllowanceResponse extends EcpayApiResponse {
  readonly AllowanceNo?: string;
  readonly IA_Allow_No?: string;
}

function errorLines(response: EcpayApiResponse): string[] {
  // Odoo calls .split("\r\n") on RtnMsg and would crash on a missing one; the
  // rewrite returns no lines instead.
  return response.RtnMsg === undefined ? [] : response.RtnMsg.split('\r\n');
}

/** account_move.py:713-717: RtnCode 1 (created) and 6160052 (exists) continue. */
export function buyerCreationResult(
  response: BuyerCreationResponse,
): { readonly ok: true } | { readonly ok: false; readonly errors: readonly string[] } {
  const code = Number(response.RtnCode);
  if (code === 1 || code === 6160052) {
    return { ok: true };
  }
  return { ok: false, errors: errorLines(response) };
}

export interface IssueInvoiceValues {
  readonly l10n_tw_edi_ecpay_invoice_id: string | false;
  readonly l10n_tw_edi_invoice_create_date: Date;
  readonly l10n_tw_edi_state: 'invoiced';
}

/**
 * account_move.py:720-730 `_l10n_tw_edi_send`: the error lines, or the values
 * written after a successful `/Issue`. The B2B create date is "now"; the B2C
 * one is the API date converted from Taipei time (the API uses "+" instead of
 * a space).
 */
export function issueInvoiceResult(input: {
  readonly response: IssueInvoiceResponse;
  readonly isB2b: boolean;
  readonly now: Date;
}):
  | { readonly ok: true; readonly values: IssueInvoiceValues; readonly message: string }
  | { readonly ok: false; readonly errors: readonly string[] } {
  if (Number(input.response.RtnCode) !== 1) {
    return { ok: false, errors: errorLines(input.response) };
  }
  const invoiceNumber = input.isB2b ? input.response.InvoiceNumber : input.response.InvoiceNo;
  // Odoo writes the API's transferred datetime string into a Datetime field;
  // the rewrite keeps the same instant as a Date.
  const createDate = input.isB2b
    ? input.now
    : new Date(
        `${transferTime(String(input.response.InvoiceDate ?? '').replaceAll('+', ' ')).replace(' ', 'T')}Z`,
      );
  return {
    ok: true,
    values: {
      l10n_tw_edi_ecpay_invoice_id: invoiceNumber ?? false,
      l10n_tw_edi_invoice_create_date: createDate,
      l10n_tw_edi_state: 'invoiced',
    },
    message: `The invoice has been successfully sent to Ecpay with Ecpay invoice number ${invoiceNumber}.`,
  };
}

/** account_move.py:738-739: the related number must exist before the lookup. */
export function queryInvoiceInfoGuard(input: {
  readonly relatedNumber?: string | false;
  readonly invoiceName: string;
}): string | null {
  if (!input.relatedNumber) {
    return `The invoice: ${input.invoiceName} has no related number`;
  }
  return null;
}

/**
 * account_move.py:755-760 `_l10n_tw_edi_update_ecpay_invoice_info`: the error
 * lines, or the invoice state from the invalid status (0 is valid). B2B reads
 * `RtnData.Invalid_Status`, B2C `IIS_Invalid_Status`.
 */
export function invoiceInfoResult(input: {
  readonly response: InvoiceInfoResponse;
  readonly isB2b: boolean;
}):
  | { readonly ok: true; readonly state: 'valid' | 'invalid' }
  | { readonly ok: false; readonly errors: readonly string[] } {
  if (Number(input.response.RtnCode) !== 1) {
    return { ok: false, errors: errorLines(input.response) };
  }
  const invalidStatus = input.isB2b
    ? Number(input.response.RtnData?.Invalid_Status)
    : Number(input.response.IIS_Invalid_Status);
  return { ok: true, state: invalidStatus === 0 ? 'valid' : 'invalid' };
}

/** account_move.py:768-773: the two guards before invalidating. */
export function invalidateGuard(input: {
  readonly ecpayInvoiceId?: string | false;
  readonly ediState?: string | false;
}): string | null {
  if (!input.ecpayInvoiceId) {
    return 'You cannot invalidate an invoice that was not sent to Ecpay.';
  }
  if (input.ediState === 'invalid') {
    return `The invoice: ${input.ecpayInvoiceId} has already been invalidated`;
  }
  return null;
}

/** account_move.py:789-791: the failure message of `/Invalid`. */
export function invalidateResult(
  response: InvalidateResponse,
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (Number(response.RtnCode) !== 1) {
    return {
      ok: false,
      error: `Fail to invalidate invoice. Error message: ${String(response.RtnMsg ?? '')}`,
    };
  }
  return { ok: true };
}

/**
 * account_move.py:811-816: the online B2C agreement goes through
 * `/AllowanceByCollegiate`, everything else through `/Allowance`.
 */
export function allowanceEndpoint(
  isB2b: boolean,
  agreementType?: string | false,
): '/Allowance' | '/AllowanceByCollegiate' {
  return !isB2b && agreementType === 'online' ? '/AllowanceByCollegiate' : '/Allowance';
}

export interface AllowanceValues {
  readonly l10n_tw_edi_refund_invoice_number: string | false;
  readonly l10n_tw_edi_refund_state?: 'to_be_agreed' | 'agreed';
}

/**
 * account_move.py:804-839 `_l10n_tw_edi_issue_allowance`: the error message,
 * or the refund values. A B2B allowance stores `AllowanceNo` only; a B2C one
 * stores `IA_Allow_No` and is "to be agreed" for an online agreement,
 * "agreed" otherwise.
 */
export function allowanceResult(input: {
  readonly response: AllowanceResponse;
  readonly isB2b: boolean;
  readonly agreementType?: string | false;
  readonly ecpayInvoiceId?: string | false;
}):
  | { readonly ok: true; readonly values: AllowanceValues; readonly message: string }
  | { readonly ok: false; readonly error: string } {
  if (Number(input.response.RtnCode) !== 1) {
    return {
      ok: false,
      error: `Fail to issue allowance for ECpay invoice. Error message: ${String(input.response.RtnMsg ?? '')}`,
    };
  }
  const values: AllowanceValues = input.isB2b
    ? { l10n_tw_edi_refund_invoice_number: input.response.AllowanceNo ?? false }
    : {
        l10n_tw_edi_refund_invoice_number: input.response.IA_Allow_No ?? false,
        l10n_tw_edi_refund_state: input.agreementType === 'online' ? 'to_be_agreed' : 'agreed',
      };
  return {
    ok: true,
    values,
    message: `Ecpay invoice number ${input.ecpayInvoiceId} has been issued allowance successfully.`,
  };
}
