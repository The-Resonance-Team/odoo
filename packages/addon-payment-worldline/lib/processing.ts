// Processing-flow decisions of Odoo 20 `payment_worldline`.
// Source (pinned 67611077d3ee):
// - payment_transaction.py `_get_specific_processing_values`
// - static/src/interactions/payment_form.js `_processTokenFlow`
// Writes, redirects and the DOM stay with the caller.

import { PROVIDER_CODE } from './const';

export interface ProcessingValuesInput {
  readonly providerCode: string;
  readonly operation: string;
  readonly state: string;
  readonly stateMessage: string;
}

export interface ProcessingValuesDecision {
  /** The transaction values to write before switching flows, or null. */
  readonly write: { readonly state: 'draft'; readonly operation: 'online_redirect' } | null;
  /** The provider-specific processing values, or null (Odoo's super()). */
  readonly values: { readonly force_flow: 'redirect' } | null;
}

/**
 * `_get_specific_processing_values`: a token payment that failed on a 3-D
 * Secure authentication request is reset to draft and switched to redirect.
 */
export function getSpecificProcessingValues(
  input: ProcessingValuesInput,
): ProcessingValuesDecision {
  if (
    input.providerCode === PROVIDER_CODE &&
    input.operation === 'online_token' &&
    input.state === 'error' &&
    input.stateMessage.endsWith('AUTHORIZATION_REQUESTED')
  ) {
    return {
      write: { state: 'draft', operation: 'online_redirect' },
      values: { force_flow: 'redirect' },
    };
  }
  return { write: null, values: null };
}

export interface ForceFlowValues {
  readonly force_flow?: string | null;
}

/**
 * `_processTokenFlow` decision: a Worldline token flow carrying
 * `force_flow === 'redirect'` is processed as a redirect flow instead.
 * Deleting the key and dispatching stay with the caller.
 */
export function shouldForceRedirectFlow(
  providerCode: string,
  processingValues: ForceFlowValues,
): boolean {
  return providerCode === PROVIDER_CODE && processingValues.force_flow === 'redirect';
}
