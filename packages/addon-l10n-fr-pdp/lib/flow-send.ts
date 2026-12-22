// Pure Flow 10 payload, send and cron decisions of Odoo 20 l10n_fr_pdp.
// Source: odoo-old/addons/l10n_fr_pdp/models/pdp_flow.py:228-272,290-362,546-558,609-637

import type { CalendarDate } from './dates';
import type { MoveFlowState } from './flow';
import { FLOW_OPEN_STATES, FLOW_SENT_STATES } from './status-codes';

/** The state guard of _build_payload (pdp_flow.py:228-238). */
export function getPayloadGuard(
  flowState: string,
  flowName: string,
): { readonly allowed: boolean; readonly message?: string } {
  if (![...FLOW_OPEN_STATES, 'error'].includes(flowState)) {
    return { allowed: false, message: 'Flow ' + flowName + ' has already been sent.' };
  }
  return { allowed: true };
}

export interface PayloadSplit {
  readonly valid: readonly MoveFlowState[];
  readonly invalidCount: number;
}

/** _build_payload's move filter (pdp_flow.py:240-247). */
export function splitPayloadMoves(moves: readonly MoveFlowState[]): PayloadSplit {
  const valid = moves.filter(
    (move) => move.status != null && move.status !== 'out_of_scope' && !move.hasError,
  );
  return { valid, invalidCount: moves.length - valid.length };
}

/** _build_payload's completion messages (pdp_flow.py:265-272). */
export function getPayloadLogMessage(validCount: number, invalidCount: number): string {
  if (invalidCount) {
    return (
      'Payload built with ' + validCount + ' valid invoice(s) and ' + invalidCount + ' error(s).'
    );
  }
  return 'Payload built successfully with ' + validCount + ' invoice(s).';
}

export interface SendSplit {
  readonly validMoveIds: readonly number[];
  readonly errorMoveIds: readonly number[];
}

/** action_send's move split (pdp_flow.py:296-308). */
export function getSendSplit(moves: readonly MoveFlowState[]): SendSplit {
  const validMoveIds: number[] = [];
  const errorMoveIds: number[] = [];
  for (const move of moves) {
    if (!move.status || move.status === 'out_of_scope') {
      continue;
    }
    if (move.hasError) {
      errorMoveIds.push(move.id);
    } else {
      validMoveIds.push(move.id);
    }
  }
  return { validMoveIds, errorMoveIds };
}

export interface SendDecisionInput {
  readonly flowState: string;
  readonly initialFlowId: number | null;
  readonly previousFlow?: {
    readonly name: string;
    readonly state: string;
    readonly sentMoveIds: readonly number[];
  } | null;
  readonly validMoveIds: readonly number[];
  readonly xmlAttachmentCount: number;
}

export type SendDecision =
  | { readonly action: 'send'; readonly sendAttempt: number | null }
  | { readonly action: 'skip'; readonly message: string };

/**
 * action_send's guards (pdp_flow.py:310-330): a rectificative flow waits for
 * the previous flow and must differ from it; an initial flow needs a valid
 * move. A flow in error records the resend attempt from its XML attachments.
 */
export function getSendDecision(input: SendDecisionInput): SendDecision {
  if (input.initialFlowId) {
    const previousFlow = input.previousFlow ?? null;
    if (previousFlow && !FLOW_SENT_STATES.includes(previousFlow.state)) {
      return {
        action: 'skip',
        message: 'Previous flow ' + previousFlow.name + ' shoul have been sent.',
      };
    }
    if (
      input.flowState !== 'error' &&
      previousFlow &&
      sameIdSet(previousFlow.sentMoveIds, input.validMoveIds)
    ) {
      return {
        action: 'skip',
        message: 'This flow is identical to the previous flow ' + previousFlow.name + '.',
      };
    }
  } else if (!input.validMoveIds.length) {
    return { action: 'skip', message: 'No valid transactions/payments to send.' };
  }
  return {
    action: 'send',
    sendAttempt: input.flowState === 'error' ? Math.max(1, input.xmlAttachmentCount) : null,
  };
}

function sameIdSet(left: readonly number[], right: readonly number[]): boolean {
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  if (leftSet.size !== rightSet.size) {
    return false;
  }
  for (const value of leftSet) {
    if (!rightSet.has(value)) {
      return false;
    }
  }
  return true;
}

/** _cron_process_company's send conditions (pdp_flow.py:609-637). */
export function getCronSendDecision(input: {
  readonly transmissionType: 'initial' | 'rectificative';
  readonly today: CalendarDate;
  readonly duePeriodStart: CalendarDate;
  readonly duePeriodEnd: CalendarDate;
  readonly errorMovesCount: number;
  readonly flowState: string;
}): boolean {
  if (input.transmissionType === 'initial') {
    if (input.today < input.duePeriodStart) {
      return false;
    }
    if (input.errorMovesCount && input.today < input.duePeriodEnd) {
      return false;
    }
    return true;
  }
  // Rectificative flows are sent as soon as they are ready, without deadline.
  return input.flowState === 'ready' && !input.errorMovesCount;
}

/** action_send_from_ui's guard (pdp_flow.py:546-558). */
export function getSendFromUiGuard(input: {
  readonly errorMovesCount: number;
  readonly ignoreErrorInvoices: boolean;
  readonly today: CalendarDate;
  readonly duePeriodEnd: CalendarDate;
}): { readonly allowed: boolean; readonly message?: string } {
  if (input.errorMovesCount && !input.ignoreErrorInvoices && input.today !== input.duePeriodEnd) {
    return {
      allowed: false,
      message:
        "This flow still contains invoices with validation errors. Fix them or use the 'Send without invalid invoices' button.",
    };
  }
  return { allowed: true };
}

/** action_open_send_wizard (pdp_flow.py:566-580): the wizard opens only with errors. */
export function shouldOpenSendWizard(errorMovesCount: number): boolean {
  return errorMovesCount > 0;
}

/** _ondelete_flow (pdp_flow.py:148-155): a sent flow cannot be deleted. */
export function canDeleteFlow(states: readonly string[]): boolean {
  return !states.some((state) => FLOW_SENT_STATES.includes(state));
}

/** action_build_payload_manual (pdp_flow.py:538-545): rejected flows are rebuilt when resent. */
export function canBuildPayloadManually(states: readonly string[]): boolean {
  return !states.includes('error');
}
