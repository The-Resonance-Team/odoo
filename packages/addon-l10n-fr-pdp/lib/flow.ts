// Pure Flow 10 scope and identity helpers of Odoo 20 l10n_fr_pdp.
// Source: odoo-old/addons/l10n_fr_pdp/models/pdp_flow.py:126-148,158-227,273-289,512-537

import type { CalendarDate, FlowReportType, PdpPeriodicity } from './dates';
import { formatFlowDate, getPeriodFlowProperties, parseCalendarDate } from './dates';
import { FLOW_SENT_STATES } from './status-codes';

export type FlowOperationType = 'sale' | 'purchase';

/** The fields of a flow that a pure decision reads. */
export interface FlowRef {
  readonly id: number;
  readonly state: string;
  readonly companyId: number;
  readonly periodStart: CalendarDate;
  readonly periodEnd: CalendarDate;
  readonly operationType: FlowOperationType;
  readonly reportType: FlowReportType;
  readonly sentMoveIds?: readonly number[];
  readonly initialFlowId?: number | null;
}

export interface MoveFlowState {
  readonly id: number;
  readonly status?: string | null;
  readonly hasError: boolean;
  readonly pdpIsSent?: boolean;
  readonly reportType?: 'transaction' | 'payment' | null;
  readonly isDownpayment?: boolean;
  readonly hasOnPaymentTax?: boolean;
  readonly isPurchase?: boolean;
  readonly isSale?: boolean;
  readonly moveType?: string;
}

/** _compute_period_status (pdp_flow.py:126-139). */
export function computePeriodStatus(
  today: CalendarDate,
  duePeriodStart: CalendarDate | null | undefined,
  duePeriodEnd: CalendarDate | null | undefined,
): 'open' | 'grace' | 'closed' | false {
  if (!duePeriodStart || !duePeriodEnd) {
    return false;
  }
  if (today < duePeriodStart) {
    return 'open';
  }
  if (today <= duePeriodEnd) {
    return 'grace';
  }
  return 'closed';
}

/** _compute_transmission_type (pdp_flow.py:140-148). */
export function computeTransmissionType(
  initialFlowId: number | null | undefined,
): 'initial' | 'rectificative' {
  return initialFlowId ? 'rectificative' : 'initial';
}

export interface TrackingIdInput {
  readonly flowId: number;
  readonly sendAttempt?: number | null;
  readonly operationType: FlowOperationType;
  readonly reportType: FlowReportType;
  readonly isRectificative: boolean;
  readonly periodStart: CalendarDate;
}

/**
 * _get_tracking_id (pdp_flow.py:273-289): the hex flow id, optional resend
 * attempt, operation and report initials, initial/rectificative marker and the
 * period start, upper-cased and left-padded to 19 characters.
 */
export function getTrackingId(input: TrackingIdInput): string {
  const parts = [input.flowId.toString(16)];
  if (input.sendAttempt) {
    parts.push('_' + input.sendAttempt);
  }
  parts.push(
    input.operationType[0],
    input.reportType[0],
    input.isRectificative ? 'R' : 'I',
    formatFlowDate(input.periodStart).slice(2),
  );
  return parts.join('').toUpperCase().padStart(19, '0');
}

export interface ScopeMoveInput {
  readonly companyId: number;
  readonly date: CalendarDate;
  readonly periodicity: PdpPeriodicity;
  readonly reportType: FlowReportType | null;
  readonly lastSentFlow?: FlowRef | null;
  readonly isPurchase: boolean;
  readonly matchedTransactions?: readonly { readonly isPurchase: boolean }[];
  readonly operationType?: FlowOperationType | null;
}

export interface FlowScope {
  readonly companyId: number;
  readonly periodStart: CalendarDate;
  readonly periodEnd: CalendarDate;
  readonly operationType: FlowOperationType;
  readonly reportType: FlowReportType | null;
}

/**
 * _get_scope_params_for_move (pdp_flow.py:158-191): the Flow 10 scope a move
 * belongs to. A move that left the scope after being reported keeps the scope
 * of the last flow it was sent in; a payment takes the operation type of the
 * transaction it pays.
 */
export function getScopeParamsForMove(input: ScopeMoveInput): FlowScope {
  const lastSentFlow = input.lastSentFlow ?? null;
  if (!input.reportType && lastSentFlow) {
    return {
      companyId: lastSentFlow.companyId,
      periodStart: lastSentFlow.periodStart,
      periodEnd: lastSentFlow.periodEnd,
      operationType: lastSentFlow.operationType,
      reportType: lastSentFlow.reportType,
    };
  }
  const periodData = getPeriodFlowProperties({
    periodicity: input.periodicity,
    date: input.date,
    reportType: input.reportType ?? 'transaction',
  });
  let operationType: FlowOperationType;
  if (input.reportType === 'transaction') {
    operationType = input.isPurchase ? 'purchase' : 'sale';
  } else if (input.matchedTransactions && input.matchedTransactions.length) {
    operationType = input.matchedTransactions[0].isPurchase ? 'purchase' : 'sale';
  } else {
    operationType = lastSentFlow?.operationType ?? input.operationType ?? 'sale';
  }
  return {
    companyId: input.companyId,
    periodStart: periodData.periodStart,
    periodEnd: periodData.periodEnd,
    operationType,
    reportType: input.reportType,
  };
}

export interface OpenFlowDecision {
  readonly isRectificative: boolean;
  readonly initialFlowId: number | null;
}

/**
 * _get_open_flow_and_create_if_needed (pdp_flow.py:192-227): a flow is created
 * when none exists for the scope or when the last one was sent (then it is a
 * rectificative flow referring to the first one).
 */
export function getOpenFlowDecision(
  existingFlows: readonly { readonly id: number; readonly state: string }[],
): OpenFlowDecision {
  const isRectificative =
    existingFlows.length > 0 &&
    FLOW_SENT_STATES.includes(existingFlows[existingFlows.length - 1].state);
  return {
    isRectificative,
    initialFlowId: isRectificative ? existingFlows[0].id : null,
  };
}

export interface FlowNameInput {
  readonly periodStart: CalendarDate;
  readonly periodEnd: CalendarDate;
  readonly reportType: FlowReportType;
  readonly operationType: FlowOperationType;
  readonly isRectificative: boolean;
}

/** The flow name built in _get_open_flow_and_create_if_needed (pdp_flow.py:203-215). */
export function buildFlowName(input: FlowNameInput): string {
  return [
    input.periodStart + ' > ' + input.periodEnd,
    input.reportType === 'transaction' ? 'Transaction' : 'Payment',
    input.operationType === 'sale' ? 'Sale' : 'Purchase',
    input.isRectificative ? 'Rect.' : 'Init.',
  ].join(' • ');
}

/** _get_moves' search domain (pdp_flow.py:512-537). */
export function getFlowMovesDomain(flow: {
  readonly companyId: number;
  readonly periodStart: CalendarDate;
  readonly periodEnd: CalendarDate;
  readonly reportType: FlowReportType;
  readonly operationType: FlowOperationType;
}): (readonly [string, string, unknown])[] {
  return [
    ['company_id', '=', flow.companyId],
    ['date', '>=', flow.periodStart],
    ['date', '<=', flow.periodEnd],
    ['state', '=', 'posted'],
    ['l10n_fr_pdp_flow_10_report_type', '=', flow.reportType],
    ['l10n_fr_pdp_flow_10_operation_type', '=', flow.operationType],
  ];
}

/** Whether a CalendarDate is a real date (used by callers before comparisons). */
export function isValidCalendarDate(value: string): boolean {
  try {
    parseCalendarDate(value);
    return true;
  } catch {
    return false;
  }
}
