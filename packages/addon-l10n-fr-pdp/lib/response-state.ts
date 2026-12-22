// Pure response-state decisions of Odoo 20 l10n_fr_pdp: PPF answer state,
// latest response code, collected amounts and the import guards.
// Source: odoo-old/addons/l10n_fr_pdp/models/account_peppol_response.py:90-101
//         odoo-old/addons/l10n_fr_pdp/models/account_move.py:147-163,222-284
//         odoo-old/addons/l10n_fr_pdp/models/account_edi_proxy_user.py:560-612,613-678

import { floatIsZero } from '@odoo/pkg-currency/float-round';

import type { CivilDateTime } from './dates';
import { PAID_CODES, PDP_STATUSES, STATUS_TO_PROCESS_CONDITION_CODE_PDP } from './status-codes';

export interface ResponsePaymentInfo {
  readonly typeCode?: string | null;
  readonly amount?: string | number | null;
  readonly currency?: string | null;
  readonly taxPercent?: string | number | null;
}

export interface PdpResponseRecord {
  readonly id: number;
  readonly flowNumber: string | null;
  readonly responseCode: string | null;
  readonly peppolState: string | null;
  readonly issueDate?: CivilDateTime | null;
  readonly paymentInfo?: readonly ResponsePaymentInfo[] | null;
  readonly ppfState?: string | null;
  /** pdp_ref_uuid, the response this one answers. */
  readonly refUuid?: string | null;
}

/** _compute_pdp_ppf_state (account_peppol_response.py:90-101). */
export function computePdpPpfState(
  responses: readonly PdpResponseRecord[],
  peppolMessageUuid: string | null | undefined,
): 'error' | 'received' | false {
  const lifecycles = responses.filter(
    (response) =>
      response.flowNumber === '6' && (response.refUuid || null) === (peppolMessageUuid || null),
  );
  const states = new Set(lifecycles.map((response) => response.responseCode));
  if (states.has('refused') || states.has('RE')) {
    return 'error';
  }
  if (lifecycles.length) {
    return 'received';
  }
  return false;
}

/**
 * _pdp_get_response_status (account_move.py:241-254): the response code of the
 * latest done flow-2 response, ordered by process condition code, issue date
 * and id. Python sorts ascending and reverses, so equal keys keep reverse
 * record order; the port sorts then reverses to match.
 */
export function getResponseStatus(responses: readonly PdpResponseRecord[]): string | null {
  const candidates = responses.filter(
    (response) => response.flowNumber === '2' && response.peppolState === 'done',
  );
  const key = (response: PdpResponseRecord): [string, string, number] => [
    (response.responseCode != null &&
      STATUS_TO_PROCESS_CONDITION_CODE_PDP.get(response.responseCode)) ||
      '0',
    response.issueDate ?? '',
    response.id,
  ];
  const sorted = [...candidates].sort((left, right) => {
    const [lc, ld, li] = key(left);
    const [rc, rd, ri] = key(right);
    if (lc !== rc) return lc < rc ? -1 : 1;
    if (ld !== rd) return ld < rd ? -1 : 1;
    return li - ri;
  });
  const latest = sorted.reverse()[0];
  return latest ? latest.responseCode : null;
}

/** _pdp_get_paid_lifecycle_amounts (account_move.py:227-240). */
export function getPaidLifecycleAmounts(
  responses: readonly PdpResponseRecord[],
): ReadonlyMap<number, number> {
  const paidResponses = responses.filter(
    (response) =>
      response.responseCode === 'PD' &&
      response.flowNumber === '2' &&
      response.ppfState !== 'error',
  );
  const collectedAmounts = new Map<number, number>();
  for (const response of paidResponses) {
    for (const paymentInfo of response.paymentInfo ?? []) {
      const percentString = paymentInfo.taxPercent;
      if (
        percentString &&
        paymentInfo.typeCode != null &&
        PAID_CODES.has(paymentInfo.typeCode) &&
        (paymentInfo.currency ?? '').toUpperCase() === 'EUR'
      ) {
        const percent = Number(percentString);
        collectedAmounts.set(
          percent,
          (collectedAmounts.get(percent) ?? 0) + Number(paymentInfo.amount ?? 0),
        );
      }
    }
  }
  return collectedAmounts;
}

/** _pdp_get_paid_lifecycle_total_amount (account_move.py:222-226). */
export function getPaidLifecycleTotalAmount(
  directionSign: number,
  collectedAmounts: ReadonlyMap<number, number>,
): number {
  let sum = 0;
  for (const amount of collectedAmounts.values()) {
    sum += amount;
  }
  return -directionSign * sum;
}

export interface TaxExtractStateInput {
  readonly peppolMessageUuid: string | null | undefined;
  readonly pdpIsSent: boolean;
  readonly responses: readonly PdpResponseRecord[];
  readonly partnerRoutingScheme: string | null | undefined;
}

/** _pdp_get_tax_extract_state (account_move.py:255-272). */
export function getTaxExtractState(
  input: TaxExtractStateInput,
): 'in_progress' | 'error' | 'done' | 'sent' | false {
  if (!input.peppolMessageUuid || !input.pdpIsSent) {
    return false;
  }
  const taxExtractResponses = input.responses.filter(
    (response) => response.flowNumber === '1' && response.peppolState === 'done',
  );
  if (!taxExtractResponses.length && input.partnerRoutingScheme === '0225') {
    return 'in_progress';
  }
  const states = new Set(taxExtractResponses.map((response) => response.responseCode));
  if (states.has('refused') || states.has('RE')) {
    return 'error';
  }
  if (states.has('AP')) {
    return 'done';
  }
  if (states.has('AB')) {
    return 'sent';
  }
  return false;
}

export interface LifecycleStateInput {
  readonly peppolMessageUuid: string | null | undefined;
  readonly peppolIsSent: boolean;
  readonly responses: readonly PdpResponseRecord[];
  readonly isSaleDocument: boolean;
}

/** _pdp_get_lifecycle_state (account_move.py:273-284). */
export function getLifecycleState(
  input: LifecycleStateInput,
): 'in_progress' | 'error' | 'sent' | false {
  if (!input.peppolMessageUuid || !input.peppolIsSent) {
    return false;
  }
  const currentStatusResponses = input.responses.filter((response) => response.flowNumber === '6');
  if (!currentStatusResponses.length) {
    return input.isSaleDocument ? 'in_progress' : false;
  }
  const states = new Set(currentStatusResponses.map((response) => response.responseCode));
  if (states.has('refused') || states.has('RE')) {
    return 'error';
  }
  return 'sent';
}

export interface LifecycleResidualInput {
  readonly paidLifecycleTotalAmount: number;
  readonly ppfMoveState: string | null | undefined;
  readonly pdpIsSent: boolean;
  readonly isSaleDocument: boolean;
  readonly paymentState: string | null | undefined;
  readonly currencyName: string;
  readonly paidAmount: number;
  readonly currencyRounding: number;
}

/**
 * _compute_pdp_lifecycle_residual (account_move.py:147-163): the collected
 * money still to report to the PPF, zeroed at the currency rounding.
 */
export function getLifecycleResidual(input: LifecycleResidualInput): number {
  const alreadySent = input.paidLifecycleTotalAmount;
  const isRelevant =
    alreadySent !== 0 ||
    ((input.ppfMoveState === 'sent' || input.ppfMoveState === 'done' || input.pdpIsSent) &&
      input.isSaleDocument &&
      (input.paymentState === 'paid' || input.paymentState === 'partial') &&
      input.currencyName === 'EUR');
  let amount = 0;
  if (isRelevant) {
    amount = input.paidAmount - alreadySent;
    if (floatIsZero(amount, { precisionRounding: input.currencyRounding })) {
      amount = 0;
    }
  }
  return amount;
}

/** _pdp_import_tax_extract (account_edi_proxy_user.py:560-581). */
export function taxExtractImportDecision(input: {
  readonly originMoveExists: boolean;
  readonly currentPdpPpfState: string | null | undefined;
  readonly hasError: boolean;
}): 'skip' | 'error' | 'sent' {
  if (!input.originMoveExists) {
    return 'skip';
  }
  if (input.currentPdpPpfState && input.currentPdpPpfState !== 'in_progress') {
    return 'skip';
  }
  return input.hasError ? 'error' : 'sent';
}

/** _pdp_import_outgoing_response (account_edi_proxy_user.py:582-612). */
export function outgoingResponseImportDecision(input: {
  readonly originMoveExists: boolean;
  readonly responseFound: boolean;
  readonly currentPdpPpfState: string | null | undefined;
  readonly hasError: boolean;
}): 'skip' | 'error' | 'sent' {
  if (!input.originMoveExists || !input.responseFound) {
    return 'skip';
  }
  if (input.currentPdpPpfState) {
    return 'skip';
  }
  return input.hasError ? 'error' : 'sent';
}

export interface IncomingResponseInput {
  readonly responseCodeLabel: string | null | undefined;
  readonly issueDate: string | null | undefined;
  readonly flowNumber: string;
  readonly refStatusCodeLabel: string | null | undefined;
}

/** The guard at the top of _pdp_import_incoming_response (account_edi_proxy_user.py:613-678). */
export function isIncomingResponseProcessable(input: IncomingResponseInput): boolean {
  return Boolean(
    input.responseCodeLabel &&
    input.issueDate &&
    (input.flowNumber !== '6' || input.refStatusCodeLabel),
  );
}

/** The failure message of _pdp_import_incoming_response (account_edi_proxy_user.py:635-652). */
export function getIncomingResponseFailureMessage(input: {
  readonly originRefStatusCode?: string | null;
  readonly refStatusCodeLabel?: string | null;
  readonly responseCodeLabel?: string | null;
  readonly responseCode?: string | null;
  readonly issueDate: string | null | undefined;
}): string {
  const responseCode = input.responseCodeLabel || input.responseCode || 'None';
  const issueDate = input.issueDate ?? 'None';
  if (input.originRefStatusCode) {
    const refStatusInfo = input.refStatusCodeLabel || input.originRefStatusCode;
    return (
      'Failed to process incoming response for status ' +
      refStatusInfo +
      " with Response Code '" +
      responseCode +
      "' issued on " +
      issueDate +
      '.'
    );
  }
  return (
    "Failed to process incoming response with Response Code '" +
    responseCode +
    "' issued on " +
    issueDate +
    '.'
  );
}

/** PDP_STATUSES lookup used by the incoming-response guards. */
export function getPdpStatusLabel(status: string | null | undefined): string | undefined {
  return status == null ? undefined : PDP_STATUSES.get(status);
}
