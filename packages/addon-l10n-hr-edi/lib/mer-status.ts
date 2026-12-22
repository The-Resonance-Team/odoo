// Pure ports of the MojEracun status values of Odoo 20.
// Source: odoo-old/addons/l10n_hr_edi/models/account_move.py
//   l10n_hr_edi_mer_action_fetch_status      :232-243
//   l10n_hr_edi_mer_action_report_paid       :246-253
// and odoo-old/addons/l10n_hr_edi/models/res_company.py:318-342 (company-wide
// status fetch).
//
// The API calls and the addendum writes are the caller's.

import { pythonStr } from './python-compat';

/** A document status row returned by a MER query endpoint. */
export interface MerDocumentStatusResponse {
  readonly ElectronicId?: unknown;
  readonly StatusId?: unknown;
  readonly DocumentProcessStatusId?: unknown;
}

/** One fiscalization message of a MER fiscalization response. */
export interface MerFiscalMessage {
  readonly status?: unknown;
  readonly errorCode?: unknown;
  readonly errorCodeDescription?: unknown;
  readonly fiscalizationRequestId?: unknown;
  readonly businessStatusReason?: unknown;
}

/** A fiscalization status response. */
export interface MerFiscalResponse {
  readonly messages: readonly MerFiscalMessage[];
  readonly channelType?: unknown;
}

/**
 * l10n_hr_edi_mer_action_fetch_status (account_move.py:232-243) and
 * _l10n_hr_mer_fetch_document_status_company (res_company.py:318-342): the
 * addendum values written from a MER document status and an optional
 * fiscalization response. Python str() semantics are kept, so a missing
 * value is 'None'. The action's str(errorCode + ' - ' + description) would
 * raise on a None part; the per-value form used elsewhere is ported. An empty
 * messages list is treated as no fiscal values, where Odoo would raise
 * IndexError.
 */
export function merStatusWriteValues(
  merResponse: MerDocumentStatusResponse,
  fiscalResponse?: MerFiscalResponse | null,
): Record<string, string> {
  const values: Record<string, string> = {
    mer_document_status: pythonStr(merResponse.StatusId),
    business_document_status: pythonStr(merResponse.DocumentProcessStatusId),
  };
  if (fiscalResponse && fiscalResponse.messages.length > 0) {
    const message = fiscalResponse.messages[fiscalResponse.messages.length - 1] as MerFiscalMessage;
    values.fiscalization_status = pythonStr(message.status);
    values.fiscalization_error = `${pythonStr(message.errorCode)} - ${pythonStr(message.errorCodeDescription)}`;
    values.fiscalization_request = pythonStr(message.fiscalizationRequestId);
    values.business_status_reason = pythonStr(message.businessStatusReason);
    values.fiscalization_channel_type = pythonStr(fiscalResponse.channelType);
  }
  return values;
}

export interface MerPaymentPlanInput {
  /** account.move.payment_state. */
  readonly paymentState?: string | null;
  readonly amountTotal: number;
  readonly amountResidual: number;
  readonly paymentReportedAmount: number;
}

export interface MerPaymentPlan {
  /** The business document status to report: '3' partial, '2' paid. */
  readonly stateToSet?: '3' | '2';
  readonly amountToReport: number;
  /** Odoo reports only when both values are truthy. */
  readonly shouldReport: boolean;
  /** payment_reported_amount after the successful report. */
  readonly reportedAmountAfter: number;
}

/**
 * l10n_hr_edi_mer_action_report_paid (account_move.py:246-253): the payment
 * state selects the business status, and the amount to report is the paid
 * amount (total minus residual) minus what was already reported.
 */
export function merPaymentReportPlan(input: MerPaymentPlanInput): MerPaymentPlan {
  const stateToSet =
    input.paymentState === 'partial' ? '3' : input.paymentState === 'paid' ? '2' : undefined;
  const amountToReport = input.amountTotal - input.amountResidual - input.paymentReportedAmount;
  return {
    stateToSet,
    amountToReport,
    shouldReport: Boolean(amountToReport) && stateToSet !== undefined,
    reportedAmountAfter: input.paymentReportedAmount + amountToReport,
  };
}
